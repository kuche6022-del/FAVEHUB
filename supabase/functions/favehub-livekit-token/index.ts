import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk";

const allowedOrigin = Deno.env.get("FAVEHUB_ALLOWED_ORIGIN") || "https://favehub.onrender.com";
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": allowedOrigin && origin === allowedOrigin ? allowedOrigin : (allowedOrigin ? "null" : (origin || "*")),
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const headers = cors(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (allowedOrigin && origin !== allowedOrigin) return json({ error: "Origin not allowed." }, 403);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Sign in is required." }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) return json({ error: "Supabase is not configured." }, 503);
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

  let body: { roomName?: string; role?: string; callId?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  let roomName = (body.roomName || "").trim().toLowerCase();
  const role = body.role || "caller";
  if (body.callId) {
    if (role !== "caller") return json({ error: "Direct calls use the caller role." }, 400);
    const { data: invite, error: inviteError } = await supabase
      .from("favehub_call_invites")
      .select("id,caller_id,recipient_id,room_name,status")
      .eq("id", body.callId)
      .or("caller_id.eq." + user.id + ",recipient_id.eq." + user.id)
      .maybeSingle();
    if (inviteError || !invite) return json({ error: "Call invitation not found or you are not a participant." }, 404);
    if (invite.status !== "accepted") return json({ error: "The call must be accepted before connecting." }, 403);
    roomName = invite.room_name;
  }
  if (!/^[a-z0-9-]{3,60}$/.test(roomName)) return json({ error: "Invalid room name." }, 400);
  if (!["caller", "host", "viewer"].includes(role)) return json({ error: "Invalid room role." }, 400);

  // A host can create a room, but cannot claim host rights in somebody else's room.
  if (role === "host") {
    const { data: existing, error: lookupError } = await supabase.from("favehub_live_rooms").select("owner_id").eq("room_name", roomName).maybeSingle();
    if (lookupError) return json({ error: "Live room authorization is not installed. Run favehub-social-upgrade.sql first." }, 503);
    if (existing && existing.owner_id !== user.id) return json({ error: "Only the room owner can broadcast in this room." }, 403);
    if (!existing) {
      const { error: insertError } = await supabase.from("favehub_live_rooms").insert({ room_name: roomName, owner_id: user.id });
      if (insertError) return json({ error: "Could not reserve this room name. Try another room code." }, 409);
    }
  } else {
    const { data: room, error: roomError } = await supabase.from("favehub_live_rooms").select("room_name").eq("room_name", roomName).maybeSingle();
    if (roomError) return json({ error: "Live room authorization is not installed. Run favehub-social-upgrade.sql first." }, 503);
    if (!room && role === "viewer") return json({ error: "This live room does not exist yet." }, 404);
  }

  const apiKey = Deno.env.get("LIVEKIT_API_KEY");
  const apiSecret = Deno.env.get("LIVEKIT_API_SECRET");
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  if (!apiKey || !apiSecret || !livekitUrl) return json({ error: "LiveKit is not configured yet. Add the three LiveKit secrets to Supabase Edge Functions." }, 503);

  const token = new AccessToken(apiKey, apiSecret, {
    identity: user.id,
    name: user.user_metadata?.display_name || user.email || "FAVEHUB member",
    ttl: "1h",
  });
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canSubscribe: true,
    canPublish: role !== "viewer",
    canPublishData: role !== "viewer",
  });
  return json({ token: await token.toJwt(), url: livekitUrl, roomName, role });
});

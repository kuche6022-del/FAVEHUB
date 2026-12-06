import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Sign in is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

  let body: { roomName?: string; role?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const roomName = body.roomName || "";
  const role = body.role || "caller";
  if (!/^[a-z0-9-]{3,60}$/.test(roomName)) return json({ error: "Invalid room name." }, 400);
  if (!["caller", "host", "viewer"].includes(role)) return json({ error: "Invalid room role." }, 400);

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

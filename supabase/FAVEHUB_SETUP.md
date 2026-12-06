# FAVEHUB setup notes

FAVEHUB uses the existing Supabase project configured in Render. Do not replace or delete any Soteria Survey tables.

## 1. Enable profile photo uploads

1. Open the Supabase project used by FAVEHUB.
2. Open **SQL Editor** and create a new query.
3. Copy and run the complete contents of `supabase/favehub-profile-setup.sql`.
4. In FAVEHUB, sign in, open **My Profile**, choose the camera button on the avatar, select a JPG/PNG/WebP image up to 5 MB, then select **Save profile**.

Profile text is saved in the signed-in user's Supabase Auth metadata. Profile images use the separate `favehub-media` storage bucket and per-user folders.

## 2. Configure LiveKit for video calls and live streaming

1. Create a LiveKit project and copy its WebSocket URL, API key and API secret.
2. Keep the API secret private. Never put it in GitHub, website JavaScript, or Render's public Vite variables.
3. Install the Supabase CLI and link it to the existing Supabase project.
4. Set the secrets from a secure terminal:

```sh
supabase secrets set LIVEKIT_URL="wss://YOUR-LIVEKIT-HOST" LIVEKIT_API_KEY="YOUR_API_KEY" LIVEKIT_API_SECRET="YOUR_API_SECRET"
```

5. Deploy the token function:

```sh
supabase functions deploy favehub-livekit-token
```

The function verifies the signed-in Supabase user and issues short-lived room tokens. Call participants can publish audio/video. Live-stream hosts can publish; viewers can subscribe without publishing.

6. Redeploy the latest FAVEHUB commit on Render so it installs `livekit-client`.

## Important

The GitHub changes add the profile editor, storage setup SQL, LiveKit browser screens and secure token function. These features are not fully live until the SQL is run, LiveKit secrets are configured, the Edge Function is deployed, and the Render deployment completes. Camera/microphone access requires HTTPS and browser permission. Real calls should be tested on two separate signed-in accounts/devices.

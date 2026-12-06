# FAVEHUB setup and deployment

FAVEHUB uses the Supabase project already configured in Render. **Do not run or replace `supabase/schema.sql` on the Soteria Survey project.** The FAVEHUB scripts below create only `favehub_*` tables and the dedicated `favehub-media` storage bucket.

## 1. Database setup (required once)

1. Open the existing Supabase project dashboard.
2. Open **SQL Editor → New query**.
3. Open [favehub-core-setup.sql](./favehub-core-setup.sql) in this repository, copy the entire file, paste it into SQL Editor and press **Run**.
4. If you have not already run the profile photo setup, run [favehub-profile-setup.sql](./favehub-profile-setup.sql) too. It creates the dedicated profile-image bucket and policies.

The core script creates FAVEHUB-only profiles, posts, likes, comments, conversations and private messages, with row-level security. It does not modify Soteria Survey tables. Existing Auth users are safely added to the FAVEHUB profile directory.

## 2. Render settings

Use the GitHub repository `kuche6022-del/FAVEHUB`, branch `main`, Static Site:
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Root directory: leave blank

Set these environment variables in Render:
- `VITE_SUPABASE_URL` = your existing Supabase project URL
- `VITE_SUPABASE_ANON_KEY` = your Supabase publishable/anon key

Never put a Supabase service-role key or LiveKit API secret in a Vite environment variable.

## 3. Video calls and live streaming

The video screens require a LiveKit project:
1. Create a LiveKit project and copy its WebSocket URL, API key and API secret.
2. Keep the API secret private.
3. Set the three secrets in Supabase Edge Functions:
```sh
supabase secrets set LIVEKIT_URL="wss://YOUR-LIVEKIT-HOST" LIVEKIT_API_KEY="YOUR_API_KEY" LIVEKIT_API_SECRET="YOUR_API_SECRET"
```
4. Deploy the token function:
```sh
supabase functions deploy favehub-livekit-token
```
5. Redeploy the latest `main` branch on Render.

Calls and streams must be tested with two separate signed-in accounts/devices. The room code is shared by participants; camera and microphone permissions must be granted over HTTPS.

## 4. What is connected

- Supabase email sign-up, sign-in and password reset
- FAVEHUB profile details and profile picture uploads
- Text posts, member profile names and persistent likes
- Private member-to-member messages with realtime updates
- Dark/light theme and installable PWA shell
- LiveKit call and broadcast screens (require the LiveKit setup above)

Photo/video attachments on posts, public Reels, notifications, comments UI, stream discovery and incoming call invitations are not included in this release; they should not be presented as working features until implemented and tested.

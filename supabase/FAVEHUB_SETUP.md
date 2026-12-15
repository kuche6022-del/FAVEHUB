# FAVEHUB setup and deployment

FAVEHUB uses the Supabase project already configured in Render. **Do not run or replace `supabase/schema.sql` on the Soteria Survey project.** These scripts use only FAVEHUB-prefixed tables and the dedicated `favehub-media` bucket.

## One-time database setup
In Supabase SQL Editor, run these scripts in order:
1. `supabase/favehub-core-setup.sql`
2. `supabase/favehub-profile-setup.sql`
3. `supabase/favehub-social-upgrade.sql`
4. `supabase/favehub-security-hardening.sql`
5. `supabase/favehub-community-messaging.sql`
6. `supabase/favehub-feature-completion.sql`

The third script adds media posts, follows, stories (24-hour expiry), notifications, reports, blocks and live-room ownership. The fourth hardens notification/report update permissions and adds moderator-only report review. The fifth adds communities, shared activity notifications, saved posts, private chat/voice storage, and read receipts. The sixth adds marketplace, verification review, referral tracking, and missing foreign-key indexes. It does not alter Soteria tables or Auth users. Storage policies limit uploads/deletes to each signed-in user's own folder. Public media URLs mean media is viewable by anyone with access to the public feed; do not upload private material.

## Render
Repository: `kuche6022-del/FAVEHUB`, branch: `main`, Static Site.
- Build: `npm install && npm run build`
- Publish directory: `dist`
- Environment: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` only

Never put a Supabase service-role key or LiveKit API secret in any `VITE_*` variable.

## LiveKit
Set Supabase Edge Function secrets (never in the browser):
```sh
supabase secrets set LIVEKIT_URL="wss://YOUR-LIVEKIT-HOST" LIVEKIT_API_KEY="YOUR_API_KEY" LIVEKIT_API_SECRET="YOUR_API_SECRET"
```
Optionally set `FAVEHUB_ALLOWED_ORIGIN` to the exact production origin, e.g. `https://favehub.onrender.com`, to restrict token requests by browser origin. Then deploy:
```sh
supabase functions deploy favehub-livekit-token
```
Host permissions are now tied to the owner of a room. Run the social upgrade SQL before deploying this token function. The room owner creates the room as host; other members can join as callers/viewers but cannot take over host publishing rights.

## Features added in this upgrade
- Photo/video posts with per-user storage folders and size/type checks
- Comments and likes with notification creation
- Member discovery and follow/unfollow
- 24-hour stories
- Reels feed based on video posts
- Notification centre with protected notification fields
- Post reporting queue, moderator review, and owner delete action
- Following-only feed and a full-screen story viewer
- Live room host ownership check
- Mobile-friendly feature controls

## Moderator setup
After creating a moderator account, run this manually in Supabase SQL Editor, replacing the example email with the moderator's account email:

```sql
insert into public.favehub_moderators(user_id)
select id from auth.users where email='moderator@example.com'
on conflict (user_id) do nothing;
```

Only a trusted project owner should add moderator rows. The moderator tab appears for those accounts after they sign in.

## Before public launch
This code does not replace a professional safety/security review. Configure email confirmation and Auth redirect URLs; enable leaked-password protection in Supabase Auth settings; add a moderation operator account in `favehub_moderators`; set a retention policy for reports; test RLS using at least two accounts; configure Supabase backups; test video upload bandwidth/storage costs; verify LiveKit on two devices; publish privacy policy, terms and community guidelines; and test account deletion/data export. The public media bucket intentionally makes uploaded media public. Story rows expire from the UI after 24 hours; schedule `select public.favehub_delete_expired_stories();` with Supabase Cron for database cleanup.

## Local development
```sh
npm install
cp .env.example .env
npm run dev
npm run build
```

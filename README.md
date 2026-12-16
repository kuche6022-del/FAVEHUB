# 9JA TREND

9JA TREND is a responsive social-networking web app and installable PWA powered by React, Supabase and optional LiveKit.

## Features
- Email/password accounts and password recovery
- Responsive layout with light/dark themes
- Photo and video posts, likes and comments
- Member discovery and follow/unfollow
- 24-hour stories and a video Reels feed
- In-app notifications for follows, likes and comments
- One-to-one private messaging
- Member profiles and profile photo uploads
- Video calls and live rooms (LiveKit setup required)
- Post reporting and owner deletion
- Installable PWA shell

## Install
Requires Node.js 20+.
```sh
npm install
cp .env.example .env
npm run dev
```
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. Only the public anon/publishable key belongs in the frontend.

## Supabase setup
Follow [supabase/9JA TREND_SETUP.md](supabase/9JA TREND_SETUP.md) and run the six 9JA TREND-specific SQL scripts in the documented order. **Do not run `supabase/schema.sql` on the shared Soteria Survey Supabase project.** The 9JA TREND-specific scripts are additive and keep all objects namespaced.

## Build and deploy
```sh
npm run build
```
Publish `dist` on Render, Netlify or Vercel. On Render use `npm install && npm run build` and publish directory `dist`.

## Security and operational notes
- Supabase Row Level Security is required; never disable it.
- Never expose service-role or LiveKit secrets through Vite variables.
- Public post/story media is visible to visitors; do not upload private media.
- Provision moderators manually in `favehub_moderators`; never expose service-role keys.
- Review reports, set backups/retention, publish policies, and test with multiple accounts before public launch.
- LiveKit host access is limited to the room owner; configure the optional allowed origin in Edge Function secrets.

# FAVEHUB

A responsive social-networking MVP/PWA starter that brings together familiar social experiences: a community feed, story UI, short-video area, profiles, and messaging entry points.

## Included
- Responsive desktop and mobile layout
- FAVEHUB branding and light/dark theme
- Demo community feed, story rail, trending topics and creator suggestions
- Supabase email/password sign-in and registration wiring
- Supabase post publishing with optional image/video upload
- PostgreSQL schema and Row Level Security policies
- PWA manifest

## Run locally
1. Install Node.js 20+.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env`.
4. For a visual demo, you can run without Supabase keys: `npm run dev`. Authentication and publishing require Supabase.
5. Open the local address printed by Vite.

## Connect Supabase
1. Create a Supabase project.
2. In Project Settings → API, copy the Project URL and anon/public key into `.env`.
3. In Supabase SQL Editor, run `supabase/schema.sql`.
4. In Storage, create a **public** bucket named `post-media`.
5. Add storage policies so authenticated users can upload only to a folder named with their own auth user ID. Example policies:

```sql
create policy "Authenticated upload to own folder" on storage.objects
for insert to authenticated
with check (bucket_id='post-media' and (storage.foldername(name))[1]=auth.uid()::text);

create policy "Public read post media" on storage.objects
for select to public using (bucket_id='post-media');

create policy "Owner can delete own media" on storage.objects
for delete to authenticated
using (bucket_id='post-media' and (storage.foldername(name))[1]=auth.uid()::text);
```

6. Set Authentication → URL Configuration with your local and production site URLs.
7. Configure email confirmation and password reset settings before public launch.

## Build
`npm run build`

The production output is in `dist/`.

## Deployment
Deploy the repository to Vercel, Netlify, Render Static Site, or another static hosting provider.
- Build command: `npm run build`
- Publish directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

## Important production work still required
This is a functioning starter/MVP foundation, not a finished global social network. Before opening to the public, add and test:
- Complete messaging UI, realtime subscriptions and conversation creation
- Working stories publishing/viewer and automatic expiry cleanup
- Dedicated vertical Reels player, video transcoding and moderation
- Camera capture, effects/filters and native push notifications
- Likes/comments/follows UI with server-side counters and notifications
- Reporting, blocking, moderation queues, age-appropriate safeguards and appeals
- Rate limiting, spam/fraud protection, abuse detection and audit logs
- Privacy policy, terms, community guidelines, account deletion and data export
- Backups, monitoring, accessibility testing and security review

Do not put a Supabase service-role key in frontend environment variables. Only use the anon/public key in this client app; enforce access with RLS.

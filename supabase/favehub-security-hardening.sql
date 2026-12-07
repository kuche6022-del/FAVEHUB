-- FAVEHUB security hardening and moderator access.
-- Run AFTER favehub-core-setup.sql, favehub-profile-setup.sql and favehub-social-upgrade.sql.
-- All objects remain namespaced; this does not touch Soteria Survey data.

-- Moderators are provisioned only by a trusted project owner in the SQL editor.
create table if not exists public.favehub_moderators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.favehub_moderators enable row level security;
drop policy if exists "FAVEHUB moderators self read" on public.favehub_moderators;
create policy "FAVEHUB moderators self read" on public.favehub_moderators
  for select to authenticated using (user_id=auth.uid());
revoke all privileges on table public.favehub_moderators from public, anon, authenticated;
grant select on public.favehub_moderators to authenticated;

-- A member may mark their own notifications read, but cannot rewrite who sent them,
-- their type, recipient, post reference, or creation timestamp.
revoke update on table public.favehub_notifications from authenticated;
grant update (is_read) on table public.favehub_notifications to authenticated;

-- Moderators can review reports. Ordinary members can only see reports they submitted.
drop policy if exists "FAVEHUB reports moderator read" on public.favehub_post_reports;
create policy "FAVEHUB reports moderator read" on public.favehub_post_reports
  for select to authenticated using (
    exists(select 1 from public.favehub_moderators m where m.user_id=auth.uid())
  );
drop policy if exists "FAVEHUB reports moderator update" on public.favehub_post_reports;
create policy "FAVEHUB reports moderator update" on public.favehub_post_reports
  for update to authenticated using (
    exists(select 1 from public.favehub_moderators m where m.user_id=auth.uid())
  ) with check (
    exists(select 1 from public.favehub_moderators m where m.user_id=auth.uid())
  );
revoke update on table public.favehub_post_reports from authenticated;
grant update (status) on table public.favehub_post_reports to authenticated;

-- Keep the notification trigger function private to the database trigger.
revoke all on function public.favehub_notify_activity() from public, anon, authenticated;

-- Moderator setup example (run manually after replacing the email):
-- insert into public.favehub_moderators(user_id)
-- select id from auth.users where email='moderator@example.com'
-- on conflict (user_id) do nothing;

-- Verify these tables remain protected by RLS.
alter table public.favehub_notifications enable row level security;
alter table public.favehub_post_reports enable row level security;

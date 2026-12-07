-- FAVEHUB social features upgrade. Additive and isolated to FAVEHUB-prefixed objects.
-- Run AFTER favehub-core-setup.sql and favehub-profile-setup.sql.
alter table public.favehub_posts add column if not exists media_url text;
alter table public.favehub_posts add column if not exists media_type text check (media_type is null or media_type in ('image','video'));
alter table public.favehub_posts drop constraint if exists favehub_posts_content_check;
alter table public.favehub_posts add constraint favehub_posts_content_check check (char_length(trim(content)) between 1 and 5000 or (media_url is not null and char_length(trim(content))=0));

create table if not exists public.favehub_follows(
 follower_id uuid not null references auth.users(id) on delete cascade,
 following_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(follower_id,following_id),
 check(follower_id<>following_id)
);
create index if not exists favehub_follows_following_idx on public.favehub_follows(following_id);

create table if not exists public.favehub_notifications(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('follow','like','comment')),
 post_id uuid references public.favehub_posts(id) on delete cascade,
 created_at timestamptz not null default now(),
 is_read boolean not null default false
);
create index if not exists favehub_notifications_user_idx on public.favehub_notifications(user_id,created_at desc);

create table if not exists public.favehub_stories(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 content text not null default '',
 media_url text,
 expires_at timestamptz not null default (now()+interval '24 hours'),
 created_at timestamptz not null default now(),
 check(char_length(content)<=1500)
);
create index if not exists favehub_stories_expiry_idx on public.favehub_stories(expires_at);

create table if not exists public.favehub_post_reports(
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 post_id uuid not null references public.favehub_posts(id) on delete cascade,
 reason text not null check(char_length(trim(reason)) between 1 and 1000),
 status text not null default 'open' check(status in ('open','reviewing','resolved','dismissed')),
 created_at timestamptz not null default now(),
 unique(reporter_id,post_id)
);

create table if not exists public.favehub_blocks(
 blocker_id uuid not null references auth.users(id) on delete cascade,
 blocked_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id),
 check(blocker_id<>blocked_id)
);

create table if not exists public.favehub_moderators(
 user_id uuid primary key references auth.users(id) on delete cascade,
 added_at timestamptz not null default now()
);

create table if not exists public.favehub_live_rooms(
 room_name text primary key check(room_name ~ '^[a-z0-9-]{3,60}$'),
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);

alter table public.favehub_follows enable row level security;
alter table public.favehub_notifications enable row level security;
alter table public.favehub_stories enable row level security;
alter table public.favehub_post_reports enable row level security;
alter table public.favehub_blocks enable row level security;
alter table public.favehub_moderators enable row level security;
alter table public.favehub_live_rooms enable row level security;
drop policy if exists "FAVEHUB moderators own read" on public.favehub_moderators;
create policy "FAVEHUB moderators own read" on public.favehub_moderators for select to authenticated using(user_id=auth.uid());
drop policy if exists "FAVEHUB moderators read reports" on public.favehub_post_reports;
create policy "FAVEHUB moderators read reports" on public.favehub_post_reports for select to authenticated using(
 exists(select 1 from public.favehub_moderators m where m.user_id=auth.uid())
);
drop policy if exists "FAVEHUB moderators update report status" on public.favehub_post_reports;
create policy "FAVEHUB moderators update report status" on public.favehub_post_reports for update to authenticated using(
 exists(select 1 from public.favehub_moderators m where m.user_id=auth.uid())
) with check(
 exists(select 1 from public.favehub_moderators m where m.user_id=auth.uid())
);

drop policy if exists "FAVEHUB follows public read" on public.favehub_follows;
create policy "FAVEHUB follows public read" on public.favehub_follows for select using(true);
drop policy if exists "FAVEHUB follows own insert" on public.favehub_follows;
create policy "FAVEHUB follows own insert" on public.favehub_follows for insert to authenticated with check(follower_id=auth.uid() and follower_id<>following_id);
drop policy if exists "FAVEHUB follows own delete" on public.favehub_follows;
create policy "FAVEHUB follows own delete" on public.favehub_follows for delete to authenticated using(follower_id=auth.uid());

drop policy if exists "FAVEHUB notifications recipient read" on public.favehub_notifications;
create policy "FAVEHUB notifications recipient read" on public.favehub_notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists "FAVEHUB notifications recipient update" on public.favehub_notifications;
create policy "FAVEHUB notifications recipient update" on public.favehub_notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

drop policy if exists "FAVEHUB stories public read active" on public.favehub_stories;
create policy "FAVEHUB stories public read active" on public.favehub_stories for select using(expires_at>now());
drop policy if exists "FAVEHUB stories own insert" on public.favehub_stories;
create policy "FAVEHUB stories own insert" on public.favehub_stories for insert to authenticated with check(user_id=auth.uid() and expires_at<=now()+interval '25 hours' and expires_at>now());
drop policy if exists "FAVEHUB stories own delete" on public.favehub_stories;
create policy "FAVEHUB stories own delete" on public.favehub_stories for delete to authenticated using(user_id=auth.uid());

drop policy if exists "FAVEHUB report own insert" on public.favehub_post_reports;
create policy "FAVEHUB report own insert" on public.favehub_post_reports for insert to authenticated with check(reporter_id=auth.uid());
drop policy if exists "FAVEHUB report own read" on public.favehub_post_reports;
create policy "FAVEHUB report own read" on public.favehub_post_reports for select to authenticated using(reporter_id=auth.uid());

drop policy if exists "FAVEHUB blocks own read" on public.favehub_blocks;
create policy "FAVEHUB blocks own read" on public.favehub_blocks for select to authenticated using(blocker_id=auth.uid());
drop policy if exists "FAVEHUB blocks own insert" on public.favehub_blocks;
create policy "FAVEHUB blocks own insert" on public.favehub_blocks for insert to authenticated with check(blocker_id=auth.uid() and blocker_id<>blocked_id);
drop policy if exists "FAVEHUB blocks own delete" on public.favehub_blocks;
create policy "FAVEHUB blocks own delete" on public.favehub_blocks for delete to authenticated using(blocker_id=auth.uid());

drop policy if exists "FAVEHUB live room read" on public.favehub_live_rooms;
create policy "FAVEHUB live room read" on public.favehub_live_rooms for select to authenticated using(true);
drop policy if exists "FAVEHUB live room owner insert" on public.favehub_live_rooms;
create policy "FAVEHUB live room owner insert" on public.favehub_live_rooms for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists "FAVEHUB live room owner delete" on public.favehub_live_rooms;
create policy "FAVEHUB live room owner delete" on public.favehub_live_rooms for delete to authenticated using(owner_id=auth.uid());

create or replace function public.favehub_notify_activity()
returns trigger language plpgsql security definer set search_path='' as $notify$
declare recipient uuid; target_post uuid; actor uuid;
begin
 if tg_table_name='favehub_follows' then
  actor:=new.follower_id; recipient:=new.following_id;
  if recipient<>actor then insert into public.favehub_notifications(user_id,actor_id,kind) values(recipient,actor,'follow'); end if;
 elsif tg_table_name='favehub_post_likes' then
  actor:=new.user_id; target_post:=new.post_id;
  select user_id into recipient from public.favehub_posts where id=target_post;
  if recipient is not null and recipient<>actor then insert into public.favehub_notifications(user_id,actor_id,kind,post_id) values(recipient,actor,'like',target_post); end if;
 elsif tg_table_name='favehub_comments' then
  actor:=new.user_id; target_post:=new.post_id;
  select user_id into recipient from public.favehub_posts where id=target_post;
  if recipient is not null and recipient<>actor then insert into public.favehub_notifications(user_id,actor_id,kind,post_id) values(recipient,actor,'comment',target_post); end if;
 end if;
 return new;
end; $notify$;

drop trigger if exists favehub_follow_notification on public.favehub_follows;
create trigger favehub_follow_notification after insert on public.favehub_follows for each row execute function public.favehub_notify_activity();
drop trigger if exists favehub_like_notification on public.favehub_post_likes;
create trigger favehub_like_notification after insert on public.favehub_post_likes for each row execute function public.favehub_notify_activity();
drop trigger if exists favehub_comment_notification on public.favehub_comments;
create trigger favehub_comment_notification after insert on public.favehub_comments for each row execute function public.favehub_notify_activity();

-- Dedicated media bucket; never use the Soteria Survey bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('favehub-media','favehub-media',true,104857600,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict(id) do update set public=true,file_size_limit=104857600,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "FAVEHUB media public read" on storage.objects;
create policy "FAVEHUB media public read" on storage.objects for select using(bucket_id='favehub-media');
drop policy if exists "FAVEHUB media owner upload" on storage.objects;
create policy "FAVEHUB media owner upload" on storage.objects for insert to authenticated with check(bucket_id='favehub-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "FAVEHUB media owner delete" on storage.objects;
create policy "FAVEHUB media owner delete" on storage.objects for delete to authenticated using(bucket_id='favehub-media' and (storage.foldername(name))[1]=auth.uid()::text);

-- Remove expired story rows safely; can be scheduled with Supabase Cron if enabled.
create or replace function public.favehub_delete_expired_stories()
returns integer language plpgsql security definer set search_path='' as $cleanup$
declare removed integer;
begin
 delete from public.favehub_stories where expires_at<=now();
 get diagnostics removed=row_count;
 return removed;
end; $cleanup$;
revoke all on function public.favehub_delete_expired_stories() from public,anon,authenticated;
grant execute on function public.favehub_delete_expired_stories() to service_role;

-- Trigger-only function: prevent direct invocation by API roles.
revoke all on function public.favehub_notify_activity() from public,anon,authenticated;

-- Realtime delivery for in-app notifications.
do $ begin
  alter publication supabase_realtime add table public.favehub_notifications;
exception when duplicate_object then null;
when undefined_object then null;
end $;

-- Explicit least-privilege Data API grants for the new social tables.
revoke all privileges on table public.favehub_follows, public.favehub_notifications, public.favehub_stories, public.favehub_post_reports, public.favehub_blocks, public.favehub_live_rooms, public.favehub_moderators from public, anon, authenticated;
grant select on public.favehub_follows, public.favehub_stories to anon, authenticated;
grant insert, delete on public.favehub_follows to authenticated;
grant insert, delete on public.favehub_stories to authenticated;
grant select on public.favehub_notifications to authenticated;
grant update(is_read) on public.favehub_notifications to authenticated;
grant select, insert on public.favehub_post_reports to authenticated;
grant update(status) on public.favehub_post_reports to authenticated;
grant select on public.favehub_moderators to authenticated;
grant select, insert, delete on public.favehub_blocks to authenticated;
grant select, insert, delete on public.favehub_live_rooms to authenticated;

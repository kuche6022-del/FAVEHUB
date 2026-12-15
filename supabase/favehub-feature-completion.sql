-- FAVEHUB feature completion and database performance indexes.
-- Run only on the FAVEHUB Supabase project, after the four core FAVEHUB setup scripts.
-- This script is additive and does not alter Soteria Survey objects.

create table if not exists public.favehub_marketplace (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  category text not null default 'General',
  price_ngn numeric(14,2) not null check (price_ngn > 0),
  contact text not null check (char_length(trim(contact)) between 3 and 80),
  image_url text,
  status text not null default 'active' check (status in ('active','paused','sold','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.favehub_marketplace enable row level security;
drop policy if exists "FAVEHUB marketplace active listings read" on public.favehub_marketplace;
create policy "FAVEHUB marketplace active listings read" on public.favehub_marketplace
  for select to anon, authenticated using (status = 'active' or seller_id = (select auth.uid()));
drop policy if exists "FAVEHUB marketplace seller insert" on public.favehub_marketplace;
create policy "FAVEHUB marketplace seller insert" on public.favehub_marketplace
  for insert to authenticated with check (seller_id = (select auth.uid()));
drop policy if exists "FAVEHUB marketplace seller update" on public.favehub_marketplace;
create policy "FAVEHUB marketplace seller update" on public.favehub_marketplace
  for update to authenticated using (seller_id = (select auth.uid())) with check (seller_id = (select auth.uid()));
drop policy if exists "FAVEHUB marketplace seller delete" on public.favehub_marketplace;
create policy "FAVEHUB marketplace seller delete" on public.favehub_marketplace
  for delete to authenticated using (seller_id = (select auth.uid()));
grant select on public.favehub_marketplace to anon, authenticated;
grant insert, update, delete on public.favehub_marketplace to authenticated;
create index if not exists favehub_marketplace_created_idx on public.favehub_marketplace(status, created_at desc);
create index if not exists favehub_marketplace_seller_idx on public.favehub_marketplace(seller_id);

create table if not exists public.favehub_verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 30 and 2000),
  profile_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewer_id uuid references auth.users(id) on delete set null,
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.favehub_verification_requests enable row level security;
drop policy if exists "FAVEHUB verification owner read" on public.favehub_verification_requests;
drop policy if exists "FAVEHUB verification moderator read" on public.favehub_verification_requests;
drop policy if exists "FAVEHUB verification authorized read" on public.favehub_verification_requests;
create policy "FAVEHUB verification authorized read" on public.favehub_verification_requests
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists(select 1 from public.favehub_moderators m where m.user_id = (select auth.uid()))
  );
drop policy if exists "FAVEHUB verification owner insert" on public.favehub_verification_requests;
create policy "FAVEHUB verification owner insert" on public.favehub_verification_requests
  for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending' and reviewer_id is null and reviewed_at is null);
drop policy if exists "FAVEHUB verification moderator update" on public.favehub_verification_requests;
create policy "FAVEHUB verification moderator update" on public.favehub_verification_requests
  for update to authenticated using (
    exists(select 1 from public.favehub_moderators m where m.user_id = (select auth.uid()))
  ) with check (
    exists(select 1 from public.favehub_moderators m where m.user_id = (select auth.uid()))
  );
grant select, insert on public.favehub_verification_requests to authenticated;
revoke update on public.favehub_verification_requests from authenticated;
grant update (status, reviewer_id, review_note, reviewed_at) on public.favehub_verification_requests to authenticated;
create index if not exists favehub_verification_user_created_idx on public.favehub_verification_requests(user_id, created_at desc);
create index if not exists favehub_verification_status_created_idx on public.favehub_verification_requests(status, created_at desc);
create index if not exists favehub_verification_reviewer_idx on public.favehub_verification_requests(reviewer_id);

create table if not exists public.favehub_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_user_id)
);
alter table public.favehub_referrals enable row level security;
drop policy if exists "FAVEHUB referral owner read" on public.favehub_referrals;
create policy "FAVEHUB referral owner read" on public.favehub_referrals
  for select to authenticated using (referrer_id = (select auth.uid()));
grant select on public.favehub_referrals to authenticated;
create index if not exists favehub_referrals_referrer_idx on public.favehub_referrals(referrer_id, created_at desc);

create table if not exists public.favehub_referral_points (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  points integer not null check (points > 0),
  reason text not null default 'Referral reward',
  created_at timestamptz not null default now()
);
alter table public.favehub_referral_points enable row level security;
drop policy if exists "FAVEHUB referral points owner read" on public.favehub_referral_points;
create policy "FAVEHUB referral points owner read" on public.favehub_referral_points
  for select to authenticated using (referrer_id = (select auth.uid()));
grant select on public.favehub_referral_points to authenticated;
create index if not exists favehub_referral_points_referrer_idx on public.favehub_referral_points(referrer_id, created_at desc);

-- Capture valid FAVEHUB referral IDs at sign-up. The private trigger function is not callable by clients.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.favehub_record_referral()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare referrer uuid;
begin
  if coalesce(new.raw_user_meta_data->>'app','') <> 'favehub' then return new; end if;
  begin
    referrer := nullif(new.raw_user_meta_data->>'referred_by','')::uuid;
  exception when invalid_text_representation then return new;
  end;
  if referrer is not null and referrer <> new.id and exists(select 1 from auth.users u where u.id = referrer) then
    insert into public.favehub_referrals(referrer_id,referred_user_id)
    values(referrer,new.id) on conflict (referred_user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.favehub_record_referral() from public, anon, authenticated;
drop trigger if exists favehub_record_referral_after_signup on auth.users;
create trigger favehub_record_referral_after_signup
after insert on auth.users for each row execute function private.favehub_record_referral();

-- Index foreign keys used by feeds, conversations, reports, and profile lookups.
create index if not exists favehub_blocks_blocked_idx on public.favehub_blocks(blocked_id);
create index if not exists favehub_comments_user_idx on public.favehub_comments(user_id);
create index if not exists favehub_communities_owner_idx on public.favehub_communities(owner_id);
create index if not exists favehub_community_updates_actor_idx on public.favehub_community_updates(actor_id);
create index if not exists favehub_community_updates_post_idx on public.favehub_community_updates(post_id);
create index if not exists favehub_conversations_member_two_idx on public.favehub_conversations(member_two);
create index if not exists favehub_live_rooms_owner_idx on public.favehub_live_rooms(owner_id);
create index if not exists favehub_messages_sender_idx on public.favehub_messages(sender_id);
create index if not exists favehub_notifications_actor_idx on public.favehub_notifications(actor_id);
create index if not exists favehub_notifications_post_idx on public.favehub_notifications(post_id);
create index if not exists favehub_post_likes_user_idx on public.favehub_post_likes(user_id);
create index if not exists favehub_post_reports_post_idx on public.favehub_post_reports(post_id);
create index if not exists favehub_posts_user_idx on public.favehub_posts(user_id);
create index if not exists favehub_saved_posts_post_idx on public.favehub_saved_posts(post_id);
create index if not exists favehub_stories_user_idx on public.favehub_stories(user_id);

-- Combine own-report and moderator-report reads into one policy.
drop policy if exists "FAVEHUB report own read" on public.favehub_post_reports;
drop policy if exists "FAVEHUB reports moderator read" on public.favehub_post_reports;
drop policy if exists "FAVEHUB reports authorized read" on public.favehub_post_reports;
create policy "FAVEHUB reports authorized read" on public.favehub_post_reports
  for select to authenticated using (
    reporter_id = (select auth.uid())
    or exists(select 1 from public.favehub_moderators m where m.user_id = (select auth.uid()))
  );


-- Evaluate auth.uid() once per statement in FAVEHUB RLS policies.
do $f$
declare p record; using_expr text; check_expr text; stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname='public' and tablename like 'favehub_%'
      and (coalesce(qual,'') like '%auth.uid()%' or coalesce(with_check,'') like '%auth.uid()%')
  loop
    using_expr := case when p.qual is null then null else replace(p.qual,'auth.uid()','(select auth.uid())') end;
    check_expr := case when p.with_check is null then null else replace(p.with_check,'auth.uid()','(select auth.uid())') end;
    stmt := format('alter policy %I on %I.%I',p.policyname,p.schemaname,p.tablename);
    if using_expr is not null then stmt := stmt || format(' using (%s)',using_expr); end if;
    if check_expr is not null then stmt := stmt || format(' with check (%s)',check_expr); end if;
    execute stmt;
  end loop;
end $;

notify pgrst, 'reload schema';

-- FAVEHUB core database setup. Additive only: all objects are FAVEHUB-prefixed.
-- This does not alter, rename, or delete Soteria Survey tables.
create table if not exists public.favehub_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  bio text,
  location text,
  website text,
  avatar_url text,
  updated_at timestamptz not null default now()
);
create table if not exists public.favehub_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists favehub_posts_created_at_idx on public.favehub_posts(created_at desc);
create table if not exists public.favehub_post_likes (
  post_id uuid not null references public.favehub_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create table if not exists public.favehub_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.favehub_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists favehub_comments_post_idx on public.favehub_comments(post_id,created_at);
create table if not exists public.favehub_conversations (
  id uuid primary key default gen_random_uuid(),
  member_one uuid not null references auth.users(id) on delete cascade,
  member_two uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (member_one < member_two),
  unique(member_one,member_two)
);
create table if not exists public.favehub_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.favehub_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists favehub_messages_conversation_idx on public.favehub_messages(conversation_id,created_at);

create or replace function public.favehub_sync_profile()
returns trigger language plpgsql security definer set search_path='' as $favehub$
begin
  -- Only create FAVEHUB profiles for users who explicitly use FAVEHUB.
  -- The Supabase project is shared with Soteria Survey and other apps.
  if coalesce(new.raw_user_meta_data->>'app','') <> 'favehub' then return new; end if;
  insert into public.favehub_profiles(id,username,display_name,bio,location,website,avatar_url,updated_at)
  values (
    new.id,
    nullif(pg_catalog.regexp_replace(coalesce(new.raw_user_meta_data->>'username',''), '^@', ''), ''),
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(coalesce(new.email,''),'@',1)),
    new.raw_user_meta_data->>'bio',
    new.raw_user_meta_data->>'location',
    new.raw_user_meta_data->>'website',
    new.raw_user_meta_data->>'avatar_url',
    now()
  )
  on conflict(id) do update set
    username=excluded.username, display_name=excluded.display_name, bio=excluded.bio,
    location=excluded.location, website=excluded.website, avatar_url=excluded.avatar_url, updated_at=now();
  return new;
end; $favehub$;
drop trigger if exists favehub_auth_profile_sync on auth.users;
create trigger favehub_auth_profile_sync after insert or update of raw_user_meta_data on auth.users
for each row execute function public.favehub_sync_profile();
revoke all on function public.favehub_sync_profile() from public, anon, authenticated;

-- Do not backfill all Auth users: this project is shared with Soteria Survey.
-- Existing FAVEHUB members are added when they next sign in to FAVEHUB.

alter table public.favehub_profiles enable row level security;
alter table public.favehub_posts enable row level security;
alter table public.favehub_post_likes enable row level security;
alter table public.favehub_comments enable row level security;
alter table public.favehub_conversations enable row level security;
alter table public.favehub_messages enable row level security;

drop policy if exists "FAVEHUB profiles public read" on public.favehub_profiles;
create policy "FAVEHUB profiles public read" on public.favehub_profiles for select using (true);
drop policy if exists "FAVEHUB profiles owner update" on public.favehub_profiles;
create policy "FAVEHUB profiles owner update" on public.favehub_profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());

drop policy if exists "FAVEHUB posts public read" on public.favehub_posts;
create policy "FAVEHUB posts public read" on public.favehub_posts for select using (true);
drop policy if exists "FAVEHUB posts own insert" on public.favehub_posts;
create policy "FAVEHUB posts own insert" on public.favehub_posts for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "FAVEHUB posts own update" on public.favehub_posts;
create policy "FAVEHUB posts own update" on public.favehub_posts for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists "FAVEHUB posts own delete" on public.favehub_posts;
create policy "FAVEHUB posts own delete" on public.favehub_posts for delete to authenticated using (user_id=auth.uid());

drop policy if exists "FAVEHUB likes public read" on public.favehub_post_likes;
create policy "FAVEHUB likes public read" on public.favehub_post_likes for select using (true);
drop policy if exists "FAVEHUB likes own insert" on public.favehub_post_likes;
create policy "FAVEHUB likes own insert" on public.favehub_post_likes for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "FAVEHUB likes own delete" on public.favehub_post_likes;
create policy "FAVEHUB likes own delete" on public.favehub_post_likes for delete to authenticated using (user_id=auth.uid());

drop policy if exists "FAVEHUB comments public read" on public.favehub_comments;
create policy "FAVEHUB comments public read" on public.favehub_comments for select using (true);
drop policy if exists "FAVEHUB comments own insert" on public.favehub_comments;
create policy "FAVEHUB comments own insert" on public.favehub_comments for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "FAVEHUB comments own delete" on public.favehub_comments;
create policy "FAVEHUB comments own delete" on public.favehub_comments for delete to authenticated using (user_id=auth.uid());

drop policy if exists "FAVEHUB conversation members read" on public.favehub_conversations;
create policy "FAVEHUB conversation members read" on public.favehub_conversations for select to authenticated using (auth.uid() in (member_one,member_two));
drop policy if exists "FAVEHUB conversation members create" on public.favehub_conversations;
create policy "FAVEHUB conversation members create" on public.favehub_conversations for insert to authenticated with check (auth.uid() in (member_one,member_two));

drop policy if exists "FAVEHUB messages members read" on public.favehub_messages;
create policy "FAVEHUB messages members read" on public.favehub_messages for select to authenticated using (
  exists(select 1 from public.favehub_conversations c where c.id=conversation_id and auth.uid() in (c.member_one,c.member_two))
);
drop policy if exists "FAVEHUB messages sender insert" on public.favehub_messages;
create policy "FAVEHUB messages sender insert" on public.favehub_messages for insert to authenticated with check (
  sender_id=auth.uid() and exists(select 1 from public.favehub_conversations c where c.id=conversation_id and auth.uid() in (c.member_one,c.member_two))
);

-- Enable realtime delivery for private chat messages (safe if already added).
do $$ begin
  alter publication supabase_realtime add table public.favehub_messages;
exception when duplicate_object then null;
when undefined_object then null;
end $$;


-- Explicit least-privilege Data API grants. New public tables are not automatically exposed on newer projects.
revoke all privileges on table public.favehub_profiles, public.favehub_posts, public.favehub_post_likes, public.favehub_comments, public.favehub_conversations, public.favehub_messages from public, anon, authenticated;
grant select on public.favehub_profiles, public.favehub_posts, public.favehub_post_likes, public.favehub_comments to anon, authenticated;
grant update on public.favehub_profiles to authenticated;
grant insert, update, delete on public.favehub_posts to authenticated;
grant insert, delete on public.favehub_post_likes to authenticated;
grant insert, delete on public.favehub_comments to authenticated;
grant select, insert on public.favehub_conversations to authenticated;
grant select, insert on public.favehub_messages to authenticated;

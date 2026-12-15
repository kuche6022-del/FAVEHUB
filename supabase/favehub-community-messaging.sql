-- FAVEHUB community, saved posts, messaging receipts, and media storage.
-- Run only on the FAVEHUB Supabase project after core, profile, social, and security setup.
-- All objects are FAVEHUB-prefixed; Soteria Survey is not modified.

create table if not exists public.favehub_communities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 90),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  category text not null default 'General',
  created_at timestamptz not null default now()
);
create table if not exists public.favehub_community_members (
  community_id uuid not null references public.favehub_communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member','owner')),
  created_at timestamptz not null default now(),
  primary key (community_id,user_id)
);
alter table public.favehub_communities enable row level security;
alter table public.favehub_community_members enable row level security;
drop policy if exists "Authenticated users can view communities" on public.favehub_communities;
create policy "Authenticated users can view communities" on public.favehub_communities for select to authenticated using (true);
drop policy if exists "Users can create their own communities" on public.favehub_communities;
drop policy if exists "Owners can create their communities" on public.favehub_communities;
create policy "Owners can create their communities" on public.favehub_communities for insert to authenticated with check (owner_id=(select auth.uid()));
drop policy if exists "Owners can update their communities" on public.favehub_communities;
create policy "Owners can update their communities" on public.favehub_communities for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
drop policy if exists "Owners can delete their communities" on public.favehub_communities;
create policy "Owners can delete their communities" on public.favehub_communities for delete to authenticated using (owner_id=(select auth.uid()));
drop policy if exists "Authenticated users can view community memberships" on public.favehub_community_members;
create policy "Authenticated users can view community memberships" on public.favehub_community_members for select to authenticated using (true);
drop policy if exists "Users can join communities as members" on public.favehub_community_members;
create policy "Users can join communities as members" on public.favehub_community_members for insert to authenticated with check (user_id=(select auth.uid()) and role='member');
drop policy if exists "Members can leave communities" on public.favehub_community_members;
create policy "Members can leave communities" on public.favehub_community_members for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,update,delete on public.favehub_communities to authenticated;
grant select,insert,delete on public.favehub_community_members to authenticated;

create or replace function public.favehub_add_community_owner()
returns trigger language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.favehub_community_members(community_id,user_id,role)
  values(new.id,new.owner_id,'owner') on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.favehub_add_community_owner() from public,anon,authenticated;
drop trigger if exists favehub_community_owner_membership on public.favehub_communities;
create trigger favehub_community_owner_membership after insert on public.favehub_communities
for each row execute function public.favehub_add_community_owner();
insert into public.favehub_community_members(community_id,user_id,role)
select id,owner_id,'owner' from public.favehub_communities on conflict do nothing;

create table if not exists public.favehub_community_updates (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('post','story','like','comment','follow','announcement')),
  actor_id uuid references auth.users(id) on delete set null,
  post_id uuid references public.favehub_posts(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  body text not null default '' check (char_length(body)<=2000),
  created_at timestamptz not null default now()
);
alter table public.favehub_community_updates enable row level security;
drop policy if exists "Signed-in members can read community updates" on public.favehub_community_updates;
create policy "Signed-in members can read community updates" on public.favehub_community_updates for select to authenticated using (true);
drop policy if exists "Moderators can publish announcements" on public.favehub_community_updates;
create policy "Moderators can publish announcements" on public.favehub_community_updates for insert to authenticated
with check (kind='announcement' and actor_id=(select auth.uid()) and exists(select 1 from public.favehub_moderators m where m.user_id=(select auth.uid())));
grant select on public.favehub_community_updates to authenticated;
grant insert on public.favehub_community_updates to authenticated;
create index if not exists favehub_community_updates_created_idx on public.favehub_community_updates(created_at desc);

create or replace function public.favehub_record_community_update()
returns trigger language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_kind text; v_actor uuid; v_post uuid; v_title text; v_body text;
begin
  if tg_table_name='favehub_posts' then
    v_kind:='post';v_actor:=new.user_id;v_post:=new.id;v_title:='New community post';v_body:=left(coalesce(new.content,''),2000);
  elsif tg_table_name='favehub_stories' then
    v_kind:='story';v_actor:=new.user_id;v_title:='New story shared';v_body:=left(coalesce(new.content,''),2000);
  elsif tg_table_name='favehub_post_likes' then
    v_kind:='like';v_actor:=new.user_id;v_post:=new.post_id;v_title:='A member liked a post';v_body:='';
  elsif tg_table_name='favehub_comments' then
    v_kind:='comment';v_actor:=new.user_id;v_post:=new.post_id;v_title:='A member commented on a post';v_body:=left(coalesce(new.content,''),2000);
  elsif tg_table_name='favehub_follows' then
    v_kind:='follow';v_actor:=new.follower_id;v_title:='A member followed someone';v_body:='';
  else return new;
  end if;
  insert into public.favehub_community_updates(kind,actor_id,post_id,title,body)
  values(v_kind,v_actor,v_post,v_title,v_body);
  return new;
end;
$$;
revoke all on function public.favehub_record_community_update() from public,anon,authenticated;
drop trigger if exists favehub_posts_community_update on public.favehub_posts;
create trigger favehub_posts_community_update after insert on public.favehub_posts for each row execute function public.favehub_record_community_update();
drop trigger if exists favehub_stories_community_update on public.favehub_stories;
create trigger favehub_stories_community_update after insert on public.favehub_stories for each row execute function public.favehub_record_community_update();
drop trigger if exists favehub_likes_community_update on public.favehub_post_likes;
create trigger favehub_likes_community_update after insert on public.favehub_post_likes for each row execute function public.favehub_record_community_update();
drop trigger if exists favehub_comments_community_update on public.favehub_comments;
create trigger favehub_comments_community_update after insert on public.favehub_comments for each row execute function public.favehub_record_community_update();
drop trigger if exists favehub_follows_community_update on public.favehub_follows;
create trigger favehub_follows_community_update after insert on public.favehub_follows for each row execute function public.favehub_record_community_update();

create table if not exists public.favehub_saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.favehub_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,post_id)
);
alter table public.favehub_saved_posts enable row level security;
drop policy if exists "Users can view their saved posts" on public.favehub_saved_posts;
create policy "Users can view their saved posts" on public.favehub_saved_posts for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists "Users can save their own posts" on public.favehub_saved_posts;
create policy "Users can save their own posts" on public.favehub_saved_posts for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Users can remove their saved posts" on public.favehub_saved_posts;
create policy "Users can remove their saved posts" on public.favehub_saved_posts for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,delete on public.favehub_saved_posts to authenticated;
create index if not exists favehub_saved_posts_user_created_idx on public.favehub_saved_posts(user_id,created_at desc);

alter table public.favehub_messages add column if not exists media_url text;
alter table public.favehub_messages add column if not exists read_at timestamptz;
drop policy if exists "FAVEHUB message recipients mark read" on public.favehub_messages;
create policy "FAVEHUB message recipients mark read" on public.favehub_messages for update to authenticated
using (
  sender_id <> (select auth.uid()) and exists(
    select 1 from public.favehub_conversations c
    where c.id=conversation_id and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)
  )
)
with check (
  sender_id <> (select auth.uid()) and exists(
    select 1 from public.favehub_conversations c
    where c.id=conversation_id and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)
  )
);
revoke update on public.favehub_messages from authenticated;
grant update(read_at) on public.favehub_messages to authenticated;
create or replace function public.favehub_guard_message_read_receipt()
returns trigger language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or auth.uid()=old.sender_id or auth.uid() is distinct from (
    select case when c.member_one=old.sender_id then c.member_two else c.member_one end
    from public.favehub_conversations c where c.id=old.conversation_id
  ) or new.id is distinct from old.id or new.conversation_id is distinct from old.conversation_id
    or new.sender_id is distinct from old.sender_id or new.body is distinct from old.body
    or new.created_at is distinct from old.created_at or new.audio_url is distinct from old.audio_url
    or new.message_type is distinct from old.message_type or new.media_url is distinct from old.media_url
    or new.read_at is null then
    raise exception 'Only the message recipient can mark a message as read';
  end if;
  return new;
end;
$$;
revoke all on function public.favehub_guard_message_read_receipt() from public,anon,authenticated;
drop trigger if exists favehub_message_read_receipt_guard on public.favehub_messages;
create trigger favehub_message_read_receipt_guard before update on public.favehub_messages
for each row execute function public.favehub_guard_message_read_receipt();
create index if not exists favehub_messages_read_idx on public.favehub_messages(conversation_id,read_at);

-- Dedicated private buckets for direct-chat media and voice notes; public feed media stays in favehub-media.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('favehub-media','favehub-media',true,104857600,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-quicktime','audio/mpeg','audio/mp4','audio/aac','audio/x-m4a','audio/wav','audio/ogg','audio/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('favehub-chat-media','favehub-chat-media',false,104857600,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-quicktime'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('favehub-voice','favehub-voice',false,15728640,array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "FAVEHUB media public read" on storage.objects;
create policy "FAVEHUB media public read" on storage.objects for select to public using(bucket_id='favehub-media');
drop policy if exists "FAVEHUB media owner upload" on storage.objects;
create policy "FAVEHUB media owner upload" on storage.objects for insert to authenticated with check(bucket_id='favehub-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "FAVEHUB media owner update" on storage.objects;
create policy "FAVEHUB media owner update" on storage.objects for update to authenticated using(bucket_id='favehub-media' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='favehub-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "FAVEHUB media owner delete" on storage.objects;
create policy "FAVEHUB media owner delete" on storage.objects for delete to authenticated using(bucket_id='favehub-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "FAVEHUB chat media conversation members read" on storage.objects;
create policy "FAVEHUB chat media conversation members read" on storage.objects for select to authenticated using(bucket_id='favehub-chat-media' and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)));
drop policy if exists "FAVEHUB chat media conversation members upload" on storage.objects;
create policy "FAVEHUB chat media conversation members upload" on storage.objects for insert to authenticated with check(bucket_id='favehub-chat-media' and (storage.foldername(name))[2]=(select auth.uid())::text and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)));
drop policy if exists "FAVEHUB chat media owner delete" on storage.objects;
create policy "FAVEHUB chat media owner delete" on storage.objects for delete to authenticated using(bucket_id='favehub-chat-media' and (storage.foldername(name))[2]=(select auth.uid())::text and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)));

drop policy if exists "FAVEHUB voice conversation members read" on storage.objects;
create policy "FAVEHUB voice conversation members read" on storage.objects for select to authenticated using(bucket_id='favehub-voice' and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)));
drop policy if exists "FAVEHUB voice member upload" on storage.objects;
create policy "FAVEHUB voice member upload" on storage.objects for insert to authenticated with check(bucket_id='favehub-voice' and (storage.foldername(name))[2]=(select auth.uid())::text and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)));
drop policy if exists "FAVEHUB voice owner delete" on storage.objects;
create policy "FAVEHUB voice owner delete" on storage.objects for delete to authenticated using(bucket_id='favehub-voice' and (storage.foldername(name))[2]=(select auth.uid())::text and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and ((select auth.uid())=c.member_one or (select auth.uid())=c.member_two)));

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='favehub_community_updates') then
    alter publication supabase_realtime add table public.favehub_community_updates;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='favehub_messages') then
    alter publication supabase_realtime add table public.favehub_messages;
  end if;
end $$;
notify pgrst,'reload schema';

-- FAVEHUB communities, saved posts, marketplace and verification.
-- Additive: does not modify or delete Soteria Survey tables.
create table if not exists public.favehub_communities(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 90),
 description text not null check(char_length(trim(description)) between 2 and 2000),
 category text not null default 'General',
 created_at timestamptz not null default now()
);
create table if not exists public.favehub_community_members(
 community_id uuid not null references public.favehub_communities(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('owner','moderator','member')),
 joined_at timestamptz not null default now(),
 primary key(community_id,user_id)
);
create table if not exists public.favehub_saved_posts(
 user_id uuid not null references auth.users(id) on delete cascade,
 post_id uuid not null references public.favehub_posts(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,post_id)
);
create table if not exists public.favehub_marketplace(
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 2 and 90),
 description text not null check(char_length(trim(description)) between 2 and 2000),
 category text not null default 'General',
 price_ngn numeric(14,2) not null check(price_ngn>0),
 contact text not null check(char_length(trim(contact)) between 5 and 100),
 image_url text,
 status text not null default 'active' check(status in ('active','sold','removed')),
 created_at timestamptz not null default now()
);
create table if not exists public.favehub_verification_requests(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check(char_length(trim(reason)) between 30 and 2000),
 profile_url text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists favehub_communities_created_idx on public.favehub_communities(created_at desc);
create index if not exists favehub_marketplace_created_idx on public.favehub_marketplace(created_at desc);
create or replace function public.favehub_add_community_owner()
returns trigger language plpgsql security definer set search_path='' as $owner$
begin
 insert into public.favehub_community_members(community_id,user_id,role) values(new.id,new.owner_id,'owner') on conflict do nothing;
 return new;
end; $owner$;
drop trigger if exists favehub_community_owner_membership on public.favehub_communities;
create trigger favehub_community_owner_membership after insert on public.favehub_communities for each row execute function public.favehub_add_community_owner();
revoke all on function public.favehub_add_community_owner() from public,anon,authenticated;

alter table public.favehub_communities enable row level security;
alter table public.favehub_community_members enable row level security;
alter table public.favehub_saved_posts enable row level security;
alter table public.favehub_marketplace enable row level security;
alter table public.favehub_verification_requests enable row level security;

drop policy if exists "FAVEHUB communities public read" on public.favehub_communities;
create policy "FAVEHUB communities public read" on public.favehub_communities for select using(true);
drop policy if exists "FAVEHUB communities authenticated create" on public.favehub_communities;
create policy "FAVEHUB communities authenticated create" on public.favehub_communities for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists "FAVEHUB communities owner update" on public.favehub_communities;
create policy "FAVEHUB communities owner update" on public.favehub_communities for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "FAVEHUB community membership public read" on public.favehub_community_members;
create policy "FAVEHUB community membership public read" on public.favehub_community_members for select using(true);
drop policy if exists "FAVEHUB member joins self" on public.favehub_community_members;
create policy "FAVEHUB member joins self" on public.favehub_community_members for insert to authenticated with check(user_id=auth.uid() and role='member');
drop policy if exists "FAVEHUB member leaves self" on public.favehub_community_members;
create policy "FAVEHUB member leaves self" on public.favehub_community_members for delete to authenticated using(user_id=auth.uid());
drop policy if exists "FAVEHUB saved posts owner read" on public.favehub_saved_posts;
create policy "FAVEHUB saved posts owner read" on public.favehub_saved_posts for select to authenticated using(user_id=auth.uid());
drop policy if exists "FAVEHUB saved posts owner insert" on public.favehub_saved_posts;
create policy "FAVEHUB saved posts owner insert" on public.favehub_saved_posts for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "FAVEHUB saved posts owner delete" on public.favehub_saved_posts;
create policy "FAVEHUB saved posts owner delete" on public.favehub_saved_posts for delete to authenticated using(user_id=auth.uid());
drop policy if exists "FAVEHUB marketplace public read active" on public.favehub_marketplace;
create policy "FAVEHUB marketplace public read active" on public.favehub_marketplace for select using(status='active');
drop policy if exists "FAVEHUB marketplace seller create" on public.favehub_marketplace;
create policy "FAVEHUB marketplace seller create" on public.favehub_marketplace for insert to authenticated with check(seller_id=auth.uid());
drop policy if exists "FAVEHUB marketplace seller update" on public.favehub_marketplace;
create policy "FAVEHUB marketplace seller update" on public.favehub_marketplace for update to authenticated using(seller_id=auth.uid()) with check(seller_id=auth.uid());
drop policy if exists "FAVEHUB marketplace seller delete" on public.favehub_marketplace;
create policy "FAVEHUB marketplace seller delete" on public.favehub_marketplace for delete to authenticated using(seller_id=auth.uid());
drop policy if exists "FAVEHUB verification owner read" on public.favehub_verification_requests;
create policy "FAVEHUB verification owner read" on public.favehub_verification_requests for select to authenticated using(user_id=auth.uid());
drop policy if exists "FAVEHUB verification owner create" on public.favehub_verification_requests;
create policy "FAVEHUB verification owner create" on public.favehub_verification_requests for insert to authenticated with check(user_id=auth.uid());
revoke all on public.favehub_communities,public.favehub_community_members,public.favehub_saved_posts,public.favehub_marketplace,public.favehub_verification_requests from public,anon,authenticated;
grant select on public.favehub_communities,public.favehub_community_members,public.favehub_marketplace to anon,authenticated;
grant insert,update on public.favehub_communities to authenticated;
grant insert,delete on public.favehub_community_members to authenticated;
grant select,insert,delete on public.favehub_saved_posts to authenticated;
grant insert,update,delete on public.favehub_marketplace to authenticated;
grant select,insert on public.favehub_verification_requests to authenticated;

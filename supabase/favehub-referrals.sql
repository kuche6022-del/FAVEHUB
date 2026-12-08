-- FAVEHUB referral tracking. Additive and isolated from Soteria Survey tables.
create table if not exists public.favehub_referrals (
 id uuid primary key default gen_random_uuid(),
 referrer_id uuid not null references auth.users(id) on delete cascade,
 referred_user_id uuid not null unique references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 check(referrer_id<>referred_user_id)
);
create index if not exists favehub_referrals_referrer_idx on public.favehub_referrals(referrer_id,created_at desc);
alter table public.favehub_referrals enable row level security;
drop policy if exists "FAVEHUB referral owner read" on public.favehub_referrals;
create policy "FAVEHUB referral owner read" on public.favehub_referrals for select to authenticated using(referrer_id=auth.uid());
revoke all on public.favehub_referrals from public,anon,authenticated;
grant select on public.favehub_referrals to authenticated;

create or replace function public.favehub_capture_referral()
returns trigger language plpgsql security definer set search_path='' as $ref$
declare referrer uuid;
begin
 if coalesce(new.raw_user_meta_data->>'app','')<>'favehub' then return new; end if;
 begin
  referrer := nullif(new.raw_user_meta_data->>'referred_by','')::uuid;
 exception when invalid_text_representation then
  return new;
 end;
 if referrer is null or referrer=new.id then return new; end if;
 if exists(select 1 from auth.users where id=referrer and coalesce(raw_user_meta_data->>'app','')='favehub') then
  insert into public.favehub_referrals(referrer_id,referred_user_id)
  values(referrer,new.id) on conflict(referred_user_id) do nothing;
 end if;
 return new;
end; $ref$;
drop trigger if exists favehub_capture_referral_after_signup on auth.users;
create trigger favehub_capture_referral_after_signup after insert on auth.users
for each row execute function public.favehub_capture_referral();
revoke all on function public.favehub_capture_referral() from public,anon,authenticated;

-- Award non-cash community points once per successful referral.
create table if not exists public.favehub_referral_points(
 id uuid primary key default gen_random_uuid(),
 referral_id uuid not null unique references public.favehub_referrals(id) on delete cascade,
 referrer_id uuid not null references auth.users(id) on delete cascade,
 points integer not null default 10 check(points>0),
 created_at timestamptz not null default now()
);
create index if not exists favehub_referral_points_owner_idx on public.favehub_referral_points(referrer_id,created_at desc);
alter table public.favehub_referral_points enable row level security;
drop policy if exists "FAVEHUB referral points owner read" on public.favehub_referral_points;
create policy "FAVEHUB referral points owner read" on public.favehub_referral_points for select to authenticated using(referrer_id=auth.uid());
revoke all on public.favehub_referral_points from public,anon,authenticated;
grant select on public.favehub_referral_points to authenticated;
create or replace function public.favehub_award_referral_points()
returns trigger language plpgsql security definer set search_path='' as $points$
begin
 insert into public.favehub_referral_points(referral_id,referrer_id,points)
 values(new.id,new.referrer_id,10) on conflict(referral_id) do nothing;
 return new;
end; $points$;
drop trigger if exists favehub_referral_points_after_insert on public.favehub_referrals;
create trigger favehub_referral_points_after_insert after insert on public.favehub_referrals
for each row execute function public.favehub_award_referral_points();
revoke all on function public.favehub_award_referral_points() from public,anon,authenticated;

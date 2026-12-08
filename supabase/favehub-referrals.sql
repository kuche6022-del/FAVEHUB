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

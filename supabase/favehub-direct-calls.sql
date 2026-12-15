-- FAVEHUB direct account-to-account call invitations.
-- Applied to the FAVEHUB Supabase project (wqcwpsgkoteulkloaaey).
create table if not exists public.favehub_call_invites (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  room_name text not null unique,
  call_type text not null check (call_type in ('voice','video')),
  status text not null default 'ringing' check (status in ('ringing','accepted','declined','ended','missed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint favehub_call_invites_distinct_users check (caller_id <> recipient_id)
);
create index if not exists favehub_call_invites_recipient_status_idx on public.favehub_call_invites(recipient_id,status,created_at desc);
create index if not exists favehub_call_invites_caller_status_idx on public.favehub_call_invites(caller_id,status,created_at desc);
alter table public.favehub_call_invites enable row level security;
drop policy if exists "Call participants can view their invitations" on public.favehub_call_invites;
create policy "Call participants can view their invitations" on public.favehub_call_invites for select to authenticated using ((select auth.uid())=caller_id or (select auth.uid())=recipient_id);
drop policy if exists "Users can invite another member" on public.favehub_call_invites;
create policy "Users can invite another member" on public.favehub_call_invites for insert to authenticated with check ((select auth.uid())=caller_id and (select auth.uid())<>recipient_id and status='ringing');
drop policy if exists "Recipients can answer and participants can end calls" on public.favehub_call_invites;
create policy "Recipients can answer and participants can end calls" on public.favehub_call_invites for update to authenticated using ((select auth.uid())=recipient_id or (select auth.uid())=caller_id) with check (((select auth.uid())=recipient_id and status in ('accepted','declined','ended')) or ((select auth.uid())=caller_id and status in ('ringing','ended','missed')));
create or replace function public.favehub_guard_call_invite_update() returns trigger language plpgsql set search_path='' as $$
begin
 if new.id is distinct from old.id or new.caller_id is distinct from old.caller_id or new.recipient_id is distinct from old.recipient_id or new.room_name is distinct from old.room_name or new.call_type is distinct from old.call_type or new.created_at is distinct from old.created_at then raise exception 'Call invitation participants and room details cannot be changed'; end if;
 if auth.uid()=old.recipient_id then
  if (old.status='ringing' and new.status not in ('accepted','declined')) or (old.status='accepted' and new.status<>'ended') or old.status not in ('ringing','accepted') then raise exception 'Recipients can answer, decline, or end an accepted call'; end if;
 elsif auth.uid()=old.caller_id then
  if new.status not in ('ringing','ended','missed') then raise exception 'Callers can only end their own calls'; end if;
 else raise exception 'Only call participants can update an invitation';
 end if;
 new.updated_at=now();return new;
end;$$;
drop trigger if exists favehub_guard_call_invite_update on public.favehub_call_invites;
create trigger favehub_guard_call_invite_update before update on public.favehub_call_invites for each row execute function public.favehub_guard_call_invite_update();
revoke all on function public.favehub_guard_call_invite_update() from public,anon;
grant execute on function public.favehub_guard_call_invite_update() to authenticated;
grant select,insert,update on public.favehub_call_invites to authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='favehub_call_invites') then alter publication supabase_realtime add table public.favehub_call_invites; end if;
end $$;
notify pgrst,'reload schema';

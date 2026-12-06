-- FAVEHUB profile photo storage setup.
-- Additive only: this does not modify or delete Soteria Survey tables.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('favehub-media','favehub-media',true,5242880,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

do $$
begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='FAVEHUB public profile images') then
  create policy "FAVEHUB public profile images" on storage.objects for select using (bucket_id='favehub-media');
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='FAVEHUB upload own profile images') then
  create policy "FAVEHUB upload own profile images" on storage.objects for insert to authenticated with check (bucket_id='favehub-media' and (storage.foldername(name))[1]=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='FAVEHUB update own profile images') then
  create policy "FAVEHUB update own profile images" on storage.objects for update to authenticated using (bucket_id='favehub-media' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='favehub-media' and (storage.foldername(name))[1]=auth.uid()::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='FAVEHUB delete own profile images') then
  create policy "FAVEHUB delete own profile images" on storage.objects for delete to authenticated using (bucket_id='favehub-media' and (storage.foldername(name))[1]=auth.uid()::text);
 end if;
end $$;

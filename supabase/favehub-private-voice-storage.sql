-- Keep private FAVEHUB voice notes private to the two conversation members.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('favehub-voice','favehub-voice',false,15728640,array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'])
on conflict(id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "FAVEHUB voice conversation members read" on storage.objects;
create policy "FAVEHUB voice conversation members read" on storage.objects for select to authenticated
using(bucket_id='favehub-voice' and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and auth.uid() in(c.member_one,c.member_two)));
drop policy if exists "FAVEHUB voice member upload" on storage.objects;
create policy "FAVEHUB voice member upload" on storage.objects for insert to authenticated
with check(bucket_id='favehub-voice' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and auth.uid() in(c.member_one,c.member_two)));
drop policy if exists "FAVEHUB voice owner delete" on storage.objects;
create policy "FAVEHUB voice owner delete" on storage.objects for delete to authenticated
using(bucket_id='favehub-voice' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.favehub_conversations c where c.id::text=(storage.foldername(name))[1] and auth.uid() in(c.member_one,c.member_two)));

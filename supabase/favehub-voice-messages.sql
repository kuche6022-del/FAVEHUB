-- FAVEHUB voice message support. Isolated to FAVEHUB objects only.
alter table public.favehub_messages add column if not exists audio_url text;
alter table public.favehub_messages add column if not exists message_type text not null default 'text';
alter table public.favehub_messages drop constraint if exists favehub_messages_body_check;
alter table public.favehub_messages add constraint favehub_messages_body_check
 check ((message_type='text' and char_length(trim(body)) between 1 and 5000)
     or (message_type='audio' and audio_url is not null and char_length(trim(body)) between 1 and 5000));
alter table public.favehub_messages drop constraint if exists favehub_messages_message_type_check;
alter table public.favehub_messages add constraint favehub_messages_message_type_check
 check(message_type in ('text','audio'));
update storage.buckets
set allowed_mime_types = array(select distinct x from unnest(coalesce(allowed_mime_types,'{}'::text[]) || array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav']) x),
    file_size_limit = greatest(file_size_limit,15728640)
where id='favehub-media';

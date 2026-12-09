-- FAVEHUB music-on-post upgrade
-- Safe additive migration: adds only two nullable columns to FAVEHUB posts.
alter table public.favehub_posts
  add column if not exists music_url text,
  add column if not exists music_title text;

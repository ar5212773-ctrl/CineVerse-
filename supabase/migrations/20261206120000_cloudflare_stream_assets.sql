-- Cloudflare Stream fields for on-demand movie and episode delivery.
alter table public.movies
  add column if not exists stream_uid text,
  add column if not exists stream_status text not null default 'not_uploaded',
  add column if not exists stream_ready_at timestamptz;

alter table public.episodes
  add column if not exists stream_uid text,
  add column if not exists stream_status text not null default 'not_uploaded',
  add column if not exists stream_ready_at timestamptz;

alter table public.movies drop constraint if exists movies_playback_type_check;
alter table public.movies add constraint movies_playback_type_check
  check (playback_type = any (array['external','hls','mp4','cloudflare']));

alter table public.episodes drop constraint if exists episodes_playback_type_check;
alter table public.episodes add constraint episodes_playback_type_check
  check (playback_type = any (array['external','hls','mp4','cloudflare']));

alter table public.movies add constraint movies_stream_status_check
  check (stream_status = any (array['not_uploaded','uploading','processing','ready','error']));
alter table public.episodes add constraint episodes_stream_status_check
  check (stream_status = any (array['not_uploaded','uploading','processing','ready','error']));

create index if not exists movies_stream_uid_idx on public.movies(stream_uid) where stream_uid is not null;
create index if not exists episodes_stream_uid_idx on public.episodes(stream_uid) where stream_uid is not null;

comment on column public.movies.stream_uid is 'Cloudflare Stream video UID; API token and signed playback tokens are never stored here.';
comment on column public.episodes.stream_uid is 'Cloudflare Stream video UID; API token and signed playback tokens are never stored here.';

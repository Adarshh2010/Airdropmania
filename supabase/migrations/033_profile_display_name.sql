alter table public.profiles
  add column if not exists display_name text;

comment on column public.profiles.display_name is
  'User-selected dashboard display name. Null falls back to full_name.';

alter table public.profiles
  drop constraint if exists profiles_display_name_length_check;

alter table public.profiles
  add constraint profiles_display_name_length_check
  check (display_name is null or char_length(btrim(display_name)) between 1 and 120);

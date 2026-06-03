insert into public.profiles (id, email, full_name, role)
select
  users.id,
  users.email,
  coalesce(
    users.raw_user_meta_data ->> 'full_name',
    users.raw_user_meta_data ->> 'name',
    split_part(users.email, '@', 1)
  ),
  'admin'
from auth.users as users
where lower(users.email) = 'admin@example.com'
on conflict (id) do update
set
  email = excluded.email,
  full_name = coalesce(public.profiles.full_name, excluded.full_name),
  role = 'admin';

update public.profiles
set role = 'admin'
where lower(email) = 'admin@example.com';

create or replace function public.generate_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
  attempts integer := 0;
begin
  loop
    candidate := 'AMX' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    attempts := attempts + 1;

    exit when not exists (
      select 1
      from public.profiles
      where referral_code = candidate
    );

    if attempts >= 25 then
      candidate := 'AMX' || upper(substr(md5(random()::text || clock_timestamp()::text || attempts::text), 1, 10));
      exit;
    end if;
  end loop;

  return candidate;
end;
$$;

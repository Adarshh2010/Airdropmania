create table if not exists public.user_active_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_fingerprint text not null,
  user_agent text,
  device_info jsonb not null default '{}'::jsonb,
  last_login_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.auth_session_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('session_activated', 'session_revoked', 'session_rejected')),
  session_fingerprint text,
  user_agent text,
  device_info jsonb not null default '{}'::jsonb,
  login_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists auth_session_audit_logs_user_created_idx
  on public.auth_session_audit_logs (user_id, created_at desc);

create index if not exists auth_session_audit_logs_event_created_idx
  on public.auth_session_audit_logs (event, created_at desc);

drop trigger if exists user_active_sessions_updated_at on public.user_active_sessions;
create trigger user_active_sessions_updated_at
  before update on public.user_active_sessions
  for each row execute procedure public.set_updated_at();

alter table public.user_active_sessions enable row level security;
alter table public.auth_session_audit_logs enable row level security;

drop policy if exists "user_active_sessions_select_own" on public.user_active_sessions;
create policy "user_active_sessions_select_own"
  on public.user_active_sessions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_active_sessions_select_admin" on public.user_active_sessions;
create policy "user_active_sessions_select_admin"
  on public.user_active_sessions for select
  to authenticated
  using (public.is_admin());

drop policy if exists "auth_session_audit_logs_select_own" on public.auth_session_audit_logs;
create policy "auth_session_audit_logs_select_own"
  on public.auth_session_audit_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "auth_session_audit_logs_select_admin" on public.auth_session_audit_logs;
create policy "auth_session_audit_logs_select_admin"
  on public.auth_session_audit_logs for select
  to authenticated
  using (public.is_admin());

create or replace function public.activate_auth_session(
  input_session_fingerprint text,
  input_user_agent text default null,
  input_device_info jsonb default '{}'::jsonb
)
returns public.user_active_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  previous_session public.user_active_sessions;
  active_session public.user_active_sessions;
  normalized_fingerprint text := nullif(btrim(input_session_fingerprint), '');
  safe_device_info jsonb := coalesce(input_device_info, '{}'::jsonb);
begin
  if current_user_id is null then
    raise exception 'Unauthorized';
  end if;

  if normalized_fingerprint is null then
    raise exception 'Session fingerprint is required';
  end if;

  select *
    into previous_session
    from public.user_active_sessions
    where user_id = current_user_id
    for update;

  if previous_session.user_id is not null
    and previous_session.session_fingerprint <> normalized_fingerprint then
    insert into public.auth_session_audit_logs (
      user_id,
      event,
      session_fingerprint,
      user_agent,
      device_info,
      login_at,
      revoked_at
    )
    values (
      current_user_id,
      'session_revoked',
      previous_session.session_fingerprint,
      previous_session.user_agent,
      previous_session.device_info,
      previous_session.last_login_at,
      now()
    );
  end if;

  insert into public.user_active_sessions (
    user_id,
    session_fingerprint,
    user_agent,
    device_info,
    last_login_at,
    updated_at
  )
  values (
    current_user_id,
    normalized_fingerprint,
    input_user_agent,
    safe_device_info,
    now(),
    now()
  )
  on conflict (user_id) do update
    set session_fingerprint = excluded.session_fingerprint,
        user_agent = excluded.user_agent,
        device_info = excluded.device_info,
        last_login_at = excluded.last_login_at,
        updated_at = now()
  returning * into active_session;

  insert into public.auth_session_audit_logs (
    user_id,
    event,
    session_fingerprint,
    user_agent,
    device_info,
    login_at
  )
  values (
    current_user_id,
    'session_activated',
    normalized_fingerprint,
    input_user_agent,
    safe_device_info,
    now()
  );

  return active_session;
end;
$$;

create or replace function public.is_current_auth_session(input_session_fingerprint text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.user_active_sessions
    where user_id = auth.uid()
      and session_fingerprint = nullif(btrim(input_session_fingerprint), '')
  );
$$;

create or replace function public.record_auth_session_rejected(
  input_session_fingerprint text,
  input_user_agent text default null,
  input_device_info jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  insert into public.auth_session_audit_logs (
    user_id,
    event,
    session_fingerprint,
    user_agent,
    device_info,
    revoked_at
  )
  values (
    auth.uid(),
    'session_rejected',
    nullif(btrim(input_session_fingerprint), ''),
    input_user_agent,
    coalesce(input_device_info, '{}'::jsonb),
    now()
  );
end;
$$;

grant execute on function public.activate_auth_session(text, text, jsonb) to authenticated;
grant execute on function public.is_current_auth_session(text) to authenticated;
grant execute on function public.record_auth_session_rejected(text, text, jsonb) to authenticated;

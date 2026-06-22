-- AMOTCX Developer Platform Phase 1.
-- Additive-only foundation for developer workspaces, sandbox keys,
-- webhook configuration, sandbox simulations, analytics, and approval review.
-- This migration intentionally does not modify consumer wallet/order/SWP tables.

create extension if not exists pgcrypto;

create table if not exists public.developer_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text not null unique,
  website_url text,
  support_email text,
  approval_status text not null default 'sandbox' check (approval_status in ('sandbox', 'pending', 'approved', 'rejected')),
  production_enabled boolean not null default false,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null
);

create table if not exists public.developer_workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'admin', 'developer', 'viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table if not exists public.developer_team_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  email text not null,
  role text not null default 'viewer' check (role in ('admin', 'developer', 'viewer')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days')
);

create table if not exists public.developer_api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  environment text not null check (environment in ('sandbox', 'production')),
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default array['sandbox:read', 'sandbox:write'],
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_used_at timestamptz,
  rotated_from uuid references public.developer_api_keys (id) on delete set null
);

create table if not exists public.developer_webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  environment text not null check (environment in ('sandbox', 'production')),
  url text not null,
  description text,
  event_types text[] not null default array['sandbox.created', 'sandbox.completed', 'sandbox.failed'],
  secret_prefix text not null,
  secret_hash text not null,
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.developer_sandbox_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  asset text not null default 'USDT',
  network text not null default 'trc20',
  payout_method text not null default 'BANK',
  amount numeric(24, 8) not null check (amount > 0),
  inr_amount numeric(24, 2) not null check (inr_amount >= 0),
  rate numeric(18, 4) not null check (rate > 0),
  status text not null default 'created' check (status in ('created', 'deposit_detected', 'processing', 'completed', 'failed', 'pending')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.developer_sandbox_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  sandbox_run_id uuid not null references public.developer_sandbox_runs (id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.developer_api_usage_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  api_key_id uuid references public.developer_api_keys (id) on delete set null,
  environment text not null check (environment in ('sandbox', 'production')),
  route text not null,
  method text not null,
  status_code integer not null,
  latency_ms integer,
  created_at timestamptz not null default now()
);

create table if not exists public.developer_audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.developer_workspaces (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.developer_approval_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.developer_workspaces (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  company_name text not null,
  website_url text,
  expected_monthly_volume text,
  use_case text not null,
  compliance_contact text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_notes text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);

create index if not exists developer_workspaces_owner_idx on public.developer_workspaces (owner_id);
create index if not exists developer_workspace_members_user_idx on public.developer_workspace_members (user_id);
create index if not exists developer_api_keys_workspace_idx on public.developer_api_keys (workspace_id, environment, status);
create index if not exists developer_webhooks_workspace_idx on public.developer_webhook_endpoints (workspace_id, environment, status);
create index if not exists developer_sandbox_runs_workspace_created_idx on public.developer_sandbox_runs (workspace_id, created_at desc);
create index if not exists developer_sandbox_events_run_idx on public.developer_sandbox_events (sandbox_run_id, created_at desc);
create index if not exists developer_api_usage_workspace_created_idx on public.developer_api_usage_events (workspace_id, created_at desc);
create index if not exists developer_audit_logs_workspace_created_idx on public.developer_audit_logs (workspace_id, created_at desc);
create index if not exists developer_approval_requests_status_idx on public.developer_approval_requests (status, created_at desc);

create or replace function public.set_developer_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists developer_workspaces_updated_at on public.developer_workspaces;
create trigger developer_workspaces_updated_at
  before update on public.developer_workspaces
  for each row execute function public.set_developer_updated_at();

drop trigger if exists developer_webhooks_updated_at on public.developer_webhook_endpoints;
create trigger developer_webhooks_updated_at
  before update on public.developer_webhook_endpoints
  for each row execute function public.set_developer_updated_at();

drop trigger if exists developer_sandbox_runs_updated_at on public.developer_sandbox_runs;
create trigger developer_sandbox_runs_updated_at
  before update on public.developer_sandbox_runs
  for each row execute function public.set_developer_updated_at();

create or replace function public.is_developer_workspace_member(
  input_workspace_id uuid,
  allowed_roles text[] default array['owner', 'admin', 'developer', 'viewer']
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.developer_workspace_members m
    where m.workspace_id = input_workspace_id
      and m.user_id = auth.uid()
      and m.role = any(allowed_roles)
  );
$$;

create or replace function public.ensure_developer_workspace()
returns public.developer_workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  profile_row public.profiles;
  workspace_row public.developer_workspaces;
  base_name text;
  slug_value text;
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select * into workspace_row
  from public.developer_workspaces
  where owner_id = current_user_id
  order by created_at asc
  limit 1;

  if found then
    return workspace_row;
  end if;

  select * into profile_row
  from public.profiles
  where id = current_user_id;

  base_name := coalesce(nullif(btrim(profile_row.full_name), ''), split_part(profile_row.email, '@', 1), 'Developer');
  slug_value := lower(regexp_replace(base_name, '[^a-zA-Z0-9]+', '-', 'g'));
  slug_value := trim(both '-' from slug_value) || '-' || substr(replace(current_user_id::text, '-', ''), 1, 8);

  insert into public.developer_workspaces (owner_id, name, slug, support_email)
  values (current_user_id, base_name || ' Workspace', slug_value, profile_row.email)
  returning * into workspace_row;

  insert into public.developer_workspace_members (workspace_id, user_id, role)
  values (workspace_row.id, current_user_id, 'owner')
  on conflict (workspace_id, user_id) do nothing;

  insert into public.developer_audit_logs (workspace_id, actor_id, action, target_type, target_id)
  values (workspace_row.id, current_user_id, 'workspace.created', 'developer_workspace', workspace_row.id);

  return workspace_row;
end;
$$;

create or replace function public.prevent_unapproved_production_developer_key()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  workspace_row public.developer_workspaces;
begin
  if new.environment <> 'production' or new.status <> 'active' then
    return new;
  end if;

  select * into workspace_row
  from public.developer_workspaces
  where id = new.workspace_id;

  if workspace_row.production_enabled is not true or workspace_row.approval_status <> 'approved' then
    raise exception 'Production API keys require approved developer access.';
  end if;

  return new;
end;
$$;

drop trigger if exists developer_api_keys_production_guard on public.developer_api_keys;
create trigger developer_api_keys_production_guard
  before insert or update on public.developer_api_keys
  for each row execute function public.prevent_unapproved_production_developer_key();

create or replace function public.protect_developer_workspace_review_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id
    or new.slug is distinct from old.slug
    or new.production_enabled is distinct from old.production_enabled
    or new.rejection_reason is distinct from old.rejection_reason
    or new.approved_at is distinct from old.approved_at
    or new.approved_by is distinct from old.approved_by then
    raise exception 'Developer workspace review fields can only be changed by admins.';
  end if;

  if new.approval_status is distinct from old.approval_status
    and not (
      new.approval_status = 'pending'
      and old.approval_status in ('sandbox', 'rejected')
    ) then
    raise exception 'Developer workspace approval status can only be changed by admins.';
  end if;

  return new;
end;
$$;

drop trigger if exists developer_workspaces_review_guard on public.developer_workspaces;
create trigger developer_workspaces_review_guard
  before update on public.developer_workspaces
  for each row execute function public.protect_developer_workspace_review_fields();

create or replace function public.protect_developer_approval_review_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if new.status is distinct from old.status
    or new.admin_notes is distinct from old.admin_notes
    or new.reviewed_at is distinct from old.reviewed_at
    or new.reviewed_by is distinct from old.reviewed_by then
    raise exception 'Developer approval review fields can only be changed by admins.';
  end if;

  return new;
end;
$$;

drop trigger if exists developer_approval_review_guard on public.developer_approval_requests;
create trigger developer_approval_review_guard
  before update on public.developer_approval_requests
  for each row execute function public.protect_developer_approval_review_fields();

alter table public.developer_workspaces enable row level security;
alter table public.developer_workspace_members enable row level security;
alter table public.developer_team_invites enable row level security;
alter table public.developer_api_keys enable row level security;
alter table public.developer_webhook_endpoints enable row level security;
alter table public.developer_sandbox_runs enable row level security;
alter table public.developer_sandbox_events enable row level security;
alter table public.developer_api_usage_events enable row level security;
alter table public.developer_audit_logs enable row level security;
alter table public.developer_approval_requests enable row level security;

create policy "developer_workspaces_select_member_or_admin"
  on public.developer_workspaces for select
  using (public.is_admin() or public.is_developer_workspace_member(id));

create policy "developer_workspaces_update_owner_admin_or_admin"
  on public.developer_workspaces for update
  using (public.is_admin() or public.is_developer_workspace_member(id, array['owner', 'admin']))
  with check (public.is_admin() or public.is_developer_workspace_member(id, array['owner', 'admin']));

create policy "developer_members_select_member_or_admin"
  on public.developer_workspace_members for select
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id));

create policy "developer_members_manage_owner_or_admin"
  on public.developer_workspace_members for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin']))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin']));

create policy "developer_team_invites_member_or_admin"
  on public.developer_team_invites for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin']))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin']));

create policy "developer_api_keys_member_or_admin"
  on public.developer_api_keys for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']));

create policy "developer_webhooks_member_or_admin"
  on public.developer_webhook_endpoints for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']));

create policy "developer_sandbox_runs_member_or_admin"
  on public.developer_sandbox_runs for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']));

create policy "developer_sandbox_events_member_or_admin"
  on public.developer_sandbox_events for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']));

create policy "developer_api_usage_member_or_admin"
  on public.developer_api_usage_events for select
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id));

create policy "developer_api_usage_insert_member_or_admin"
  on public.developer_api_usage_events for insert
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']));

create policy "developer_audit_logs_select_member_or_admin"
  on public.developer_audit_logs for select
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id));

create policy "developer_audit_logs_insert_member_or_admin"
  on public.developer_audit_logs for insert
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin', 'developer']));

create policy "developer_approval_requests_member_or_admin"
  on public.developer_approval_requests for all
  using (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin']))
  with check (public.is_admin() or public.is_developer_workspace_member(workspace_id, array['owner', 'admin']));

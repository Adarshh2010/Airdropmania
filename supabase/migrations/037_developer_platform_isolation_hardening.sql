-- Developer platform isolation hardening.
-- This migration intentionally touches only developer_* tables.

-- Developer audit, usage, and sandbox event records are trust records.
-- They must be written by audited server routes, not directly by browser clients.
revoke insert, update, delete on public.developer_audit_logs from authenticated;
revoke insert, update, delete on public.developer_api_usage_events from authenticated;
revoke insert, update, delete on public.developer_sandbox_events from authenticated;
revoke insert, update, delete on public.developer_approval_requests from authenticated;

-- Webhook endpoint secrets follow the same rule as API keys:
-- raw secrets are shown once, hashes are stored server-side, hashes are never readable.
revoke select on public.developer_webhook_endpoints from authenticated;
grant select (
  id,
  workspace_id,
  environment,
  url,
  description,
  event_types,
  secret_prefix,
  status,
  created_by,
  created_at,
  updated_at
) on public.developer_webhook_endpoints to authenticated;

-- Webhook secret creation and rotation must pass through server routes so the
-- secret_hash column is never client-controlled.
revoke insert, update, delete on public.developer_webhook_endpoints from authenticated;

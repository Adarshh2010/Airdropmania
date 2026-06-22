-- Developer API secret hardening only.
-- Does not reference or modify consumer financial tables.

revoke select on public.developer_api_keys from authenticated;
grant select (
  id,
  workspace_id,
  environment,
  name,
  key_prefix,
  scopes,
  status,
  created_by,
  created_at,
  revoked_at,
  last_used_at,
  rotated_from
) on public.developer_api_keys to authenticated;

-- API key creation, rotation, and revocation must pass through audited server
-- routes. RLS remains enabled as an additional row-isolation boundary.
revoke insert, update, delete on public.developer_api_keys from authenticated;


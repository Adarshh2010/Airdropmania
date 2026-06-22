import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { jsonError } from '@/lib/security/api'

async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) return { error: jsonError('Unauthorized', 401) }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'admin') return { error: jsonError('Admin access required.', 403) }
  return { supabase, user }
}

export async function GET() {
  const auth = await requireAdmin()
  if ('error' in auth) return auth.error

  const [workspaces, requests, keys, runs, audits] = await Promise.all([
    auth.supabase
      .from('developer_workspaces')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    auth.supabase
      .from('developer_approval_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    auth.supabase
      .from('developer_api_keys')
      .select('id, workspace_id, environment, key_prefix, status, created_at, revoked_at')
      .order('created_at', { ascending: false })
      .limit(100),
    auth.supabase
      .from('developer_sandbox_runs')
      .select('id, workspace_id, status, amount, inr_amount, asset, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    auth.supabase
      .from('developer_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(80),
  ])

  if (workspaces.error || requests.error || keys.error || runs.error || audits.error) {
    return jsonError('Could not load developer admin data.', 400)
  }

  return NextResponse.json({
    workspaces: workspaces.data ?? [],
    approvalRequests: requests.data ?? [],
    apiKeys: keys.data ?? [],
    sandboxRuns: runs.data ?? [],
    auditLogs: audits.data ?? [],
  })
}

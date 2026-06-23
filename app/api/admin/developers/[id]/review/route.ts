import { NextResponse } from 'next/server'
import { getDeveloperServiceClient, insertDeveloperAudit } from '@/lib/developers'
import { createClient } from '@/lib/supabase/server'
import { jsonError, requireSameOrigin } from '@/lib/security/api'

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

export async function POST(
  request: Request,
  contextParams: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const auth = await requireAdmin()
  if ('error' in auth) return auth.error

  const { id } = await contextParams.params
  const body = (await request.json().catch(() => ({}))) as {
    decision?: string
    notes?: string
  }
  const approved = body.decision === 'approved'
  const status = approved ? 'approved' : 'rejected'
  const now = new Date().toISOString()
  const notes = String(body.notes ?? '').trim().slice(0, 500)
  const developerDb = getDeveloperServiceClient()
  if (!developerDb) {
    return jsonError('Developer approval review is temporarily unavailable.', 503)
  }

  const { data: approvalRequest, error: requestError } = await developerDb
    .from('developer_approval_requests')
    .update({
      status,
      admin_notes: notes || null,
      reviewed_at: now,
      reviewed_by: auth.user.id,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (requestError || !approvalRequest) {
    return jsonError('Could not review developer request.', 400)
  }

  const { error: workspaceError } = await developerDb
    .from('developer_workspaces')
    .update({
      approval_status: status,
      production_enabled: approved,
      rejection_reason: approved ? null : notes || 'Production access was not approved.',
      approved_at: approved ? now : null,
      approved_by: approved ? auth.user.id : null,
    })
    .eq('id', approvalRequest.workspace_id)

  if (workspaceError) return jsonError('Could not update developer workspace.', 400)

  await insertDeveloperAudit(
    auth.supabase,
    approvalRequest.workspace_id,
    auth.user.id,
    approved ? 'approval.approved' : 'approval.rejected',
    {
      targetType: 'developer_approval_request',
      targetId: id,
      metadata: { notes },
    },
  )

  return NextResponse.json({ request: approvalRequest })
}

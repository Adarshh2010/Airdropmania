import { NextResponse } from 'next/server'
import {
  insertDeveloperAudit,
  insertDeveloperSandboxEvent,
  isDeveloperContext,
  nextSandboxStatus,
  recordDeveloperUsage,
  requireDeveloperWorkspace,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin, safeErrorMessage } from '@/lib/security/api'

export async function POST(
  request: Request,
  contextParams: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-sandbox-advance', getClientIp(request), {
    limit: 60,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  try {
    const { id } = await contextParams.params
    const { data: current, error: currentError } = await context.supabase
      .from('developer_sandbox_runs')
      .select('*')
      .eq('id', id)
      .eq('workspace_id', context.workspace.id)
      .single()

    if (currentError || !current) return jsonError('Sandbox simulation not found.', 404)

    const nextStatus = nextSandboxStatus(current.status)
    const { data, error } = await context.supabase
      .from('developer_sandbox_runs')
      .update({
        status: nextStatus,
        completed_at: nextStatus === 'completed' ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .eq('workspace_id', context.workspace.id)
      .select('*')
      .single()

    if (error) return jsonError(safeErrorMessage(error, 'Could not advance sandbox simulation.'), 400)

    await insertDeveloperSandboxEvent(
      context.supabase,
      context.workspace.id,
      id,
      `sandbox.${nextStatus}`,
      { id, status: nextStatus },
    )

    await Promise.all([
      insertDeveloperAudit(
        context.supabase,
        context.workspace.id,
        context.user.id,
        'sandbox.advanced',
        {
          targetType: 'developer_sandbox_run',
          targetId: id,
          metadata: { from: current.status, to: nextStatus },
        },
      ),
      recordDeveloperUsage(
        context.supabase,
        context.workspace.id,
        `/api/developers/sandbox/${id}/advance`,
        'POST',
        200,
      ),
    ])

    return NextResponse.json({ run: data })
  } catch (error) {
    return jsonError(safeErrorMessage(error, 'Could not advance sandbox simulation.'), 400)
  }
}

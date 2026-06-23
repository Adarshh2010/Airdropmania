import { NextResponse } from 'next/server'
import { isDeveloperContext, requireDeveloperWorkspace } from '@/lib/developers'
import { jsonError } from '@/lib/security/api'

export async function GET() {
  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const [keysRes, webhooksRes, runsRes, usageRes, auditRes] = await Promise.all([
    context.supabase
      .from('developer_api_keys')
      .select('id, environment, status')
      .eq('workspace_id', context.workspace.id),
    context.supabase
      .from('developer_webhook_endpoints')
      .select('id, environment, status')
      .eq('workspace_id', context.workspace.id),
    context.supabase
      .from('developer_sandbox_runs')
      .select('id, status, inr_amount, created_at')
      .eq('workspace_id', context.workspace.id)
      .order('created_at', { ascending: false })
      .limit(100),
    context.supabase
      .from('developer_api_usage_events')
      .select('id, status_code, created_at')
      .eq('workspace_id', context.workspace.id)
      .order('created_at', { ascending: false })
      .limit(100),
    context.supabase
      .from('developer_audit_logs')
      .select('id, action, created_at')
      .eq('workspace_id', context.workspace.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  if (keysRes.error || webhooksRes.error || runsRes.error || usageRes.error || auditRes.error) {
    return jsonError('Could not load developer analytics.', 400)
  }

  const runs = runsRes.data ?? []
  const usage = usageRes.data ?? []
  const completed = runs.filter((run) => run.status === 'completed')
  const totalSandboxInr = runs.reduce((sum, run) => sum + Number(run.inr_amount ?? 0), 0)
  const successRate = runs.length ? Math.round((completed.length / runs.length) * 100) : 0

  return NextResponse.json({
    summary: {
      activeKeys: (keysRes.data ?? []).filter((key) => key.status === 'active').length,
      webhookEndpoints: (webhooksRes.data ?? []).filter((webhook) => webhook.status === 'active').length,
      sandboxRuns: runs.length,
      completedSandboxRuns: completed.length,
      totalSandboxInr,
      successRate,
      apiEvents: usage.length,
    },
    runs,
    usage,
    audit: auditRes.data ?? [],
  })
}

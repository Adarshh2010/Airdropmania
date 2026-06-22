import { NextResponse } from 'next/server'
import {
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
  sanitizeText,
  sanitizeUrl,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin } from '@/lib/security/api'

export async function GET() {
  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const { data: members } = await context.supabase
    .from('developer_workspace_members')
    .select('id, user_id, role, created_at, profiles(email, full_name, display_name)')
    .eq('workspace_id', context.workspace.id)
    .order('created_at', { ascending: true })

  return NextResponse.json({
    workspace: context.workspace,
    members: members ?? [],
  })
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-workspace-update', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const body = (await request.json().catch(() => ({}))) as {
    name?: string
    websiteUrl?: string
    supportEmail?: string
  }

  const name = sanitizeText(body.name, 80)
  const websiteUrl = sanitizeUrl(body.websiteUrl)
  const supportEmail = sanitizeText(body.supportEmail, 160).toLowerCase()

  if (!name) return jsonError('Enter workspace name.', 400)
  if (body.websiteUrl && !websiteUrl) return jsonError('Enter a valid website URL.', 400)
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
    return jsonError('Enter a valid support email.', 400)
  }

  const { data, error } = await context.supabase
    .from('developer_workspaces')
    .update({
      name,
      website_url: websiteUrl || null,
      support_email: supportEmail || null,
    })
    .eq('id', context.workspace.id)
    .select('*')
    .single()

  if (error) return jsonError('Could not update developer workspace.', 400)

  await insertDeveloperAudit(
    context.supabase,
    context.workspace.id,
    context.user.id,
    'workspace.updated',
    { targetType: 'developer_workspace', targetId: context.workspace.id },
  )

  return NextResponse.json({ workspace: data })
}

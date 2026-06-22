import { NextResponse } from 'next/server'
import {
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
  sanitizeText,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin } from '@/lib/security/api'

const ROLES = new Set(['admin', 'developer', 'viewer'])

export async function GET() {
  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const [members, invites] = await Promise.all([
    context.supabase
      .from('developer_workspace_members')
      .select('id, user_id, role, created_at, profiles(email, full_name, display_name)')
      .eq('workspace_id', context.workspace.id)
      .order('created_at', { ascending: true }),
    context.supabase
      .from('developer_team_invites')
      .select('*')
      .eq('workspace_id', context.workspace.id)
      .order('created_at', { ascending: false }),
  ])

  if (members.error || invites.error) return jsonError('Could not load team.', 400)
  return NextResponse.json({
    members: members.data ?? [],
    invites: invites.data ?? [],
  })
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-team-invite', getClientIp(request), {
    limit: 20,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const body = (await request.json().catch(() => ({}))) as {
    email?: string
    role?: string
  }
  const email = sanitizeText(body.email, 160).toLowerCase()
  const role = ROLES.has(String(body.role)) ? String(body.role) : 'viewer'

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError('Enter a valid invite email.', 400)
  }

  const { data, error } = await context.supabase
    .from('developer_team_invites')
    .insert({
      workspace_id: context.workspace.id,
      email,
      role,
      invited_by: context.user.id,
    })
    .select('*')
    .single()

  if (error) return jsonError('Could not create team invite.', 400)

  await insertDeveloperAudit(
    context.supabase,
    context.workspace.id,
    context.user.id,
    'team.invite_created',
    {
      targetType: 'developer_team_invite',
      targetId: data.id,
      metadata: { email, role },
    },
  )

  return NextResponse.json({ invite: data })
}

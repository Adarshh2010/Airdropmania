import { NextResponse } from 'next/server'
import {
  getDeveloperServiceClient,
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
  sanitizeText,
  sanitizeUrl,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin } from '@/lib/security/api'

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-approval-request', getClientIp(request), {
    limit: 8,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const body = (await request.json().catch(() => ({}))) as {
    companyName?: string
    websiteUrl?: string
    expectedMonthlyVolume?: string
    useCase?: string
    complianceContact?: string
  }

  const companyName = sanitizeText(body.companyName, 100)
  const websiteUrl = sanitizeUrl(body.websiteUrl)
  const expectedMonthlyVolume = sanitizeText(body.expectedMonthlyVolume, 80)
  const useCase = sanitizeText(body.useCase, 600)
  const complianceContact = sanitizeText(body.complianceContact, 160).toLowerCase()

  if (!companyName) return jsonError('Enter company name.', 400)
  if (body.websiteUrl && !websiteUrl) return jsonError('Enter a valid website URL.', 400)
  if (!useCase || useCase.length < 20) return jsonError('Enter a clear use case.', 400)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(complianceContact)) {
    return jsonError('Enter a valid compliance contact email.', 400)
  }

  const { data: existingRequest } = await context.supabase
    .from('developer_approval_requests')
    .select('id')
    .eq('workspace_id', context.workspace.id)
    .eq('status', 'pending')
    .limit(1)
    .maybeSingle()

  if (existingRequest) {
    return jsonError('A production access request is already under review.', 409)
  }

  const developerDb = getDeveloperServiceClient()
  if (!developerDb) {
    return jsonError('Developer approval requests are temporarily unavailable.', 503)
  }
  const { data, error } = await developerDb
    .from('developer_approval_requests')
    .insert({
      workspace_id: context.workspace.id,
      requested_by: context.user.id,
      company_name: companyName,
      website_url: websiteUrl || null,
      expected_monthly_volume: expectedMonthlyVolume || null,
      use_case: useCase,
      compliance_contact: complianceContact,
    })
    .select('*')
    .single()

  if (error) return jsonError('Could not submit production access request.', 400)

  const { error: workspaceError } = await developerDb
    .from('developer_workspaces')
    .update({ approval_status: 'pending' })
    .eq('id', context.workspace.id)

  if (workspaceError) {
    await developerDb
      .from('developer_approval_requests')
      .delete()
      .eq('id', data.id)
      .eq('workspace_id', context.workspace.id)
    return jsonError('Could not submit production access request safely.', 409)
  }

  await insertDeveloperAudit(
    context.supabase,
    context.workspace.id,
    context.user.id,
    'approval.requested',
    { targetType: 'developer_approval_request', targetId: data.id },
  )

  return NextResponse.json({ request: data })
}

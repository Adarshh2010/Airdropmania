import { createClient } from '@/lib/supabase/client'
import type { PaymentMethodRow } from '@/lib/db/types'
import { maskAccountNumber } from '@/lib/db/format'

const SWP_PLAN_COLUMNS =
  'id, user_id, amount, frequency, execution_day, payment_method_id, status, next_execution_date, last_execution_date, created_at, updated_at'

const SWP_LOG_COLUMNS =
  'id, plan_id, user_id, scheduled_for, amount, usdt_amount, rate, payment_method_id, status, failure_reason, order_id, notification_status, created_at, updated_at'

export type SwpStatus = 'active' | 'paused' | 'completed' | 'cancelled'
export type SwpFrequency = 'monthly'
export type SwpExecutionStatus =
  | 'scheduled'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'skipped'

export type SwpPlanRow = {
  id: string
  user_id: string
  amount: number | string
  frequency: SwpFrequency
  execution_day: number
  payment_method_id: string | null
  status: SwpStatus
  next_execution_date: string
  last_execution_date: string | null
  created_at: string
  updated_at: string
}

export type SwpExecutionLogRow = {
  id: string
  plan_id: string
  user_id: string
  scheduled_for: string
  amount: number | string
  usdt_amount: number | string | null
  rate: number | string | null
  payment_method_id: string | null
  status: SwpExecutionStatus
  failure_reason: string | null
  order_id: string | null
  notification_status: Record<string, unknown>
  created_at: string
  updated_at: string
}

export type SwpPlan = SwpPlanRow & {
  amount: number
  paymentMethod: PaymentMethodRow | null
}

export type SwpExecutionLog = SwpExecutionLogRow & {
  amount: number
  usdt_amount: number | null
  rate: number | null
  paymentMethod: PaymentMethodRow | null
}

export type SwpOverview = {
  plans: SwpPlan[]
  logs: SwpExecutionLog[]
}

function toNumber(value: number | string | null | undefined) {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function nextSwpExecutionDate(executionDay: number, from = new Date()) {
  const day = Math.min(28, Math.max(1, Math.trunc(executionDay)))
  let year = from.getFullYear()
  let month = from.getMonth()

  if (from.getDate() > day) {
    month += 1
    if (month > 11) {
      month = 0
      year += 1
    }
  }

  return `${year}-${pad(month + 1)}-${pad(day)}`
}

export function formatSwpDate(value: string | null | undefined) {
  if (!value) return 'Not scheduled'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatSwpShortDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
}

export function daysUntilSwp(value: string | null | undefined) {
  if (!value) return null
  const target = new Date(`${value}T00:00:00`).getTime()
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.max(0, Math.ceil((target - today.getTime()) / 86_400_000))
}

export function swpStatusLabel(status: SwpStatus | SwpExecutionStatus) {
  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function describePaymentMethod(method: PaymentMethodRow | null) {
  if (!method) return 'No payout method'
  if (method.type === 'upi' || method.upi_id) {
    return method.upi_id ? `UPI • ${method.upi_id}` : 'UPI'
  }

  const bankName = method.bank_name || 'Bank account'
  const account = method.account_number
    ? maskAccountNumber(method.account_number)
    : 'Saved payout'

  return `${bankName} • ${account}`
}

function attachPaymentMethods<T extends { payment_method_id: string | null }>(
  rows: T[],
  methods: PaymentMethodRow[],
) {
  const byId = new Map(methods.map((method) => [method.id, method]))
  return rows.map((row) => ({
    ...row,
    paymentMethod: row.payment_method_id
      ? byId.get(row.payment_method_id) ?? null
      : null,
  }))
}

async function fetchPaymentMethodsByIds(userId: string, ids: string[]) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)))
  if (uniqueIds.length === 0) return []

  const supabase = createClient()
  const { data, error } = await supabase
    .from('payment_methods')
    .select('*')
    .eq('user_id', userId)
    .in('id', uniqueIds)

  if (error) throw error
  return (data ?? []) as PaymentMethodRow[]
}

export async function fetchSwpPlans(userId: string) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('swp_plans')
    .select(SWP_PLAN_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error

  const rows = (data ?? []) as SwpPlanRow[]
  const methods = await fetchPaymentMethodsByIds(
    userId,
    rows.map((row) => row.payment_method_id).filter(Boolean) as string[],
  )

  return attachPaymentMethods(rows, methods).map((plan) => ({
    ...plan,
    amount: toNumber(plan.amount),
  })) as SwpPlan[]
}

export async function fetchSwpExecutionLogs(userId: string, limit = 20) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('swp_execution_logs')
    .select(SWP_LOG_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error

  const rows = (data ?? []) as SwpExecutionLogRow[]
  const methods = await fetchPaymentMethodsByIds(
    userId,
    rows.map((row) => row.payment_method_id).filter(Boolean) as string[],
  )

  return attachPaymentMethods(rows, methods).map((log) => ({
    ...log,
    amount: toNumber(log.amount),
    usdt_amount: log.usdt_amount == null ? null : toNumber(log.usdt_amount),
    rate: log.rate == null ? null : toNumber(log.rate),
  })) as SwpExecutionLog[]
}

export async function fetchSwpOverview(userId: string): Promise<SwpOverview> {
  const [plans, logs] = await Promise.all([
    fetchSwpPlans(userId),
    fetchSwpExecutionLogs(userId),
  ])

  return { plans, logs }
}

export async function createSwpPlan(
  userId: string,
  input: {
    amount: number
    executionDay: number
    paymentMethodId: string
  },
) {
  const supabase = createClient()
  const payload = {
    user_id: userId,
    amount: input.amount,
    frequency: 'monthly' as const,
    execution_day: Math.min(28, Math.max(1, Math.trunc(input.executionDay))),
    payment_method_id: input.paymentMethodId,
    status: 'active' as const,
    next_execution_date: nextSwpExecutionDate(input.executionDay),
  }

  const { data, error } = await supabase
    .from('swp_plans')
    .insert(payload)
    .select(SWP_PLAN_COLUMNS)
    .single()

  if (error) throw error
  return data as SwpPlanRow
}

export async function updateSwpPlan(
  userId: string,
  planId: string,
  input: {
    amount?: number
    executionDay?: number
    paymentMethodId?: string
  },
) {
  const updates: Record<string, number | string> = {}

  if (input.amount !== undefined) updates.amount = input.amount
  if (input.executionDay !== undefined) {
    const executionDay = Math.min(28, Math.max(1, Math.trunc(input.executionDay)))
    updates.execution_day = executionDay
    updates.next_execution_date = nextSwpExecutionDate(executionDay)
  }
  if (input.paymentMethodId !== undefined) {
    updates.payment_method_id = input.paymentMethodId
  }

  const supabase = createClient()
  const { data, error } = await supabase
    .from('swp_plans')
    .update(updates)
    .eq('id', planId)
    .eq('user_id', userId)
    .select(SWP_PLAN_COLUMNS)
    .single()

  if (error) throw error
  return data as SwpPlanRow
}

export async function setSwpPlanStatus(
  userId: string,
  planId: string,
  status: Extract<SwpStatus, 'active' | 'paused' | 'cancelled'>,
  executionDay?: number,
) {
  const updates: Record<string, string> = { status }
  if (status === 'active' && executionDay) {
    updates.next_execution_date = nextSwpExecutionDate(executionDay)
  }

  const supabase = createClient()
  const { data, error } = await supabase
    .from('swp_plans')
    .update(updates)
    .eq('id', planId)
    .eq('user_id', userId)
    .select(SWP_PLAN_COLUMNS)
    .single()

  if (error) throw error
  return data as SwpPlanRow
}

export type AdminSwpPlan = SwpPlanRow & {
  amount: number
  profile: {
    email: string | null
    full_name: string | null
  } | null
  paymentMethod: PaymentMethodRow | null
}

export type AdminSwpLog = SwpExecutionLog & {
  profile: {
    email: string | null
    full_name: string | null
  } | null
}

export async function fetchAdminSwpData() {
  const supabase = createClient()
  const [plansResult, logsResult] = await Promise.all([
    supabase
      .from('swp_plans')
      .select(`${SWP_PLAN_COLUMNS}, profiles(email, full_name), payment_methods(*)`)
      .order('next_execution_date', { ascending: true })
      .limit(100),
    supabase
      .from('swp_execution_logs')
      .select(`${SWP_LOG_COLUMNS}, profiles(email, full_name), payment_methods(*)`)
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  if (plansResult.error) throw plansResult.error
  if (logsResult.error) throw logsResult.error

  const firstRelation = <T>(value: T | T[] | null | undefined): T | null =>
    Array.isArray(value) ? value[0] ?? null : value ?? null

  const plans = ((plansResult.data ?? []) as unknown as Array<
    SwpPlanRow & {
      profiles: AdminSwpPlan['profile'] | AdminSwpPlan['profile'][]
      payment_methods: PaymentMethodRow | PaymentMethodRow[] | null
    }
  >).map((plan) => ({
    ...plan,
    amount: toNumber(plan.amount),
    profile: firstRelation(plan.profiles),
    paymentMethod: firstRelation(plan.payment_methods),
  }))

  const logs = ((logsResult.data ?? []) as unknown as Array<
    SwpExecutionLogRow & {
      profiles: AdminSwpLog['profile'] | AdminSwpLog['profile'][]
      payment_methods: PaymentMethodRow | PaymentMethodRow[] | null
    }
  >).map((log) => ({
    ...log,
    amount: toNumber(log.amount),
    usdt_amount: log.usdt_amount == null ? null : toNumber(log.usdt_amount),
    rate: log.rate == null ? null : toNumber(log.rate),
    profile: firstRelation(log.profiles),
    paymentMethod: firstRelation(log.payment_methods),
  }))

  return { plans, logs }
}

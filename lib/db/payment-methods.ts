import { createClient } from '@/lib/supabase/client'
import type { PaymentMethodRow } from '@/lib/db/types'
import { maskAccountNumber } from '@/lib/db/format'

const PAYMENT_METHOD_COLUMNS =
  'id, user_id, type, bank_name, account_number, ifsc, upi_id, upi_qr_url, account_holder, created_at'

export type BankPaymentMethod = {
  id: string
  type: 'bank'
  bankName: string
  accountNumber: string
  ifscCode: string
  accountHolder: string
  primary: boolean
}

export type CdmPaymentMethod = {
  id: string
  type: 'cdm'
  bankName: string
  accountNumber: string
  accountHolder: string
  primary: boolean
}

export type UpiPaymentMethod = {
  id: string
  type: 'upi'
  upiId: string
  upiQrUrl: string
  accountHolder: string
  primary: boolean
}

export type PaymentMethod =
  | BankPaymentMethod
  | CdmPaymentMethod
  | UpiPaymentMethod

function isUpiRow(row: PaymentMethodRow) {
  return row.type === 'upi' || Boolean(row.upi_id?.trim())
}

function rowToUi(
  row: PaymentMethodRow,
  primary: boolean,
  mask = true,
): PaymentMethod {
  if (isUpiRow(row)) {
    return {
      id: row.id,
      type: 'upi',
      upiId: row.upi_id ?? '',
      upiQrUrl: row.upi_qr_url ?? '',
      accountHolder: row.account_holder ?? '',
      primary,
    }
  }

  const accountNumber = row.account_number ?? ''
  if (row.type === 'cdm') {
    return {
      id: row.id,
      type: 'cdm',
      bankName: row.bank_name ?? '',
      accountNumber: mask ? maskAccountNumber(accountNumber) : accountNumber,
      accountHolder: row.account_holder ?? '',
      primary,
    }
  }

  return {
    id: row.id,
    type: 'bank',
    bankName: row.bank_name ?? '',
    accountNumber: mask ? maskAccountNumber(accountNumber) : accountNumber,
    ifscCode: row.ifsc ?? '',
    accountHolder: row.account_holder ?? '',
    primary,
  }
}

export async function fetchPaymentMethods(
  userId: string,
  options?: { mask?: boolean },
) {
  const mask = options?.mask !== false
  const supabase = createClient()
  const { data, error } = await supabase
    .from('payment_methods')
    .select(PAYMENT_METHOD_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) throw error
  const rows = (data ?? []) as PaymentMethodRow[]
  const seen = new Set<string>()
  return rows.map((row) => {
    const type = row.type ?? (row.upi_id?.trim() ? 'upi' : 'bank')
    const primary = !seen.has(type)
    seen.add(type)
    return rowToUi(row, primary, mask)
  })
}

/** Full account numbers for checkout payout selection. */
export async function fetchPaymentMethodsForCheckout(userId: string) {
  return fetchPaymentMethods(userId, { mask: false })
}

export async function fetchPaymentMethodRaw(userId: string, id: string) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('payment_methods')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .single()

  if (error) throw error
  return data as PaymentMethodRow
}

export async function insertPaymentMethod(
  userId: string,
  input:
    | {
        type: 'cdm'
        bankName: string
        accountNumber: string
        accountHolder: string
      }
    | {
        type: 'bank'
        bankName: string
        accountNumber: string
        ifscCode: string
        accountHolder: string
      }
    | {
        type: 'upi'
        upiId: string
        upiQrUrl: string | null
        accountHolder: string
      },
) {
  const supabase = createClient()

  const payload: {
    user_id: string
    type: 'bank' | 'upi' | 'cdm'
    bank_name: string | null
    account_number: string | null
    ifsc: string | null
    account_holder: string
    upi_id: string | null
    upi_qr_url: string | null
  } =
    input.type === 'bank'
      ? {
          user_id: userId,
          type: 'bank',
          bank_name: input.bankName,
          account_number: input.accountNumber,
          ifsc: input.ifscCode,
          account_holder: input.accountHolder,
          upi_id: null,
          upi_qr_url: null,
        }
      : input.type === 'cdm'
        ? {
            user_id: userId,
            type: 'cdm',
            bank_name: input.bankName,
            account_number: input.accountNumber,
            ifsc: null,
            account_holder: input.accountHolder,
            upi_id: null,
            upi_qr_url: null,
          }
      : {
          user_id: userId,
          type: 'upi',
          upi_id: input.upiId,
          upi_qr_url: input.upiQrUrl || null,
          account_holder: input.accountHolder,
          bank_name: null,
          account_number: null,
          ifsc: null,
        }

  const { data, error } = await supabase
    .from('payment_methods')
    .insert(payload)
    .select('*')
    .single()

  if (error) throw error
  const rows = await fetchPaymentMethods(userId)
  const created = rows.find((m) => m.id === data.id)
  return created ?? rowToUi(data as PaymentMethodRow, rows.length === 0)
}

export async function updatePaymentMethod(
  userId: string,
  id: string,
  input: {
    bankName?: string
    accountNumber?: string
    ifscCode?: string
    upiId?: string
    upiQrUrl?: string | null
    accountHolder?: string
  },
) {
  const supabase = createClient()
  const updates: Record<string, string | null> = {}
  if (input.bankName !== undefined) updates.bank_name = input.bankName
  if (input.accountNumber !== undefined)
    updates.account_number = input.accountNumber
  if (input.ifscCode !== undefined) updates.ifsc = input.ifscCode
  if (input.upiId !== undefined) updates.upi_id = input.upiId
  if (input.upiQrUrl !== undefined) updates.upi_qr_url = input.upiQrUrl || null
  if (input.accountHolder !== undefined)
    updates.account_holder = input.accountHolder

  const { data, error } = await supabase
    .from('payment_methods')
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single()

  if (error) throw error
  const rows = await fetchPaymentMethods(userId)
  const updated = rows.find((m) => m.id === id)
  return updated ?? rowToUi(data as PaymentMethodRow, false)
}

export async function deletePaymentMethod(userId: string, id: string) {
  const supabase = createClient()
  const { error } = await supabase
    .from('payment_methods')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)

  if (error) throw error
}

export async function setPrimaryPaymentMethod(userId: string, id: string) {
  const supabase = createClient()
  const { data: target, error: fetchError } = await supabase
    .from('payment_methods')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .single()

  if (fetchError) throw fetchError

  const row = target as PaymentMethodRow
  const targetType = row.type ?? (row.upi_id?.trim() ? 'upi' : 'bank')
  const { data: others, error: listError } = await supabase
    .from('payment_methods')
    .select('id')
    .eq('user_id', userId)
    .eq('type', targetType)
    .neq('id', id)

  if (listError) throw listError

  const { error: bumpError } = await supabase
    .from('payment_methods')
    .update({ created_at: new Date().toISOString() })
    .eq('id', id)

  if (bumpError) throw bumpError

  for (const other of others ?? []) {
    await supabase
      .from('payment_methods')
      .update({
        created_at: new Date(Date.now() - 1000).toISOString(),
      })
      .eq('id', other.id)
  }

  void row
}

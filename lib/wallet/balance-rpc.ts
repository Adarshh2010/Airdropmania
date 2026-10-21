/**
 * Balance-changing RPCs run only with the service role, with the user id
 * taken from the server-verified session (migration 058). Until that
 * migration is applied the *_for_user functions do not exist, so we fall back
 * to the legacy user-scoped function once.
 *
 * Server-only — never import on the client side.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

type RpcError = { code?: string; message: string; details?: string; hint?: string }
type RpcResult<T> = { data: T | null; error: RpcError | null }

function isMissingFunction(error: RpcError | null) {
  if (!error) return false
  return error.code === 'PGRST202' || /could not find the function|function .* does not exist/i.test(error.message)
}

export async function callBalanceRpc<T>(input: {
  adminSupabase: SupabaseClient | null
  userSupabase: SupabaseClient
  userId: string
  name: 'credit_wallet_deposit' | 'create_wallet_order'
  args: Record<string, unknown>
}): Promise<RpcResult<T>> {
  if (input.adminSupabase) {
    const result = (await input.adminSupabase.rpc(`${input.name}_for_user`, {
      input_user_id: input.userId,
      ...input.args,
    })) as RpcResult<T>
    if (!isMissingFunction(result.error)) return result
    console.warn(`[balance-rpc] ${input.name}_for_user missing; apply migration 058`)
  }

  return (await input.userSupabase.rpc(input.name, input.args)) as RpcResult<T>
}

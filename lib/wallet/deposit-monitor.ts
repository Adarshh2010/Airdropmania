export async function creditDeposit(
  adminSupabase: SupabaseClient,
  deposit: DepositCandidate,
): Promise<boolean> {
  const attempts = [
    {
      name: 'with_log_index',
      args: {
        input_address_id: deposit.addressId,
        input_user_id: deposit.userId,
        input_network: deposit.network,
        input_asset: deposit.asset,
        input_tx_hash: deposit.txHash,
        input_amount: deposit.amount,
        input_log_index: Number.isFinite(deposit.logIndex) ? deposit.logIndex : 0,
      },
    },
    {
      name: 'legacy',
      args: {
        input_address_id: deposit.addressId,
        input_user_id: deposit.userId,
        input_network: deposit.network,
        input_asset: deposit.asset,
        input_tx_hash: deposit.txHash,
        input_amount: deposit.amount,
      },
    },
  ]

  let lastError: Error | null = null

  for (const attempt of attempts) {
    const { data: credited, error } = await adminSupabase.rpc(
      'credit_detected_deposit',
      attempt.args,
    )

    if (!error) {
      return Boolean(credited)
    }

    const message = error.message.toLowerCase()
    const isSignatureMismatch = /function.*does not exist|wrong number of arguments|unknown argument|unexpected.*input_log_index|no overload|attribute.*not found/i.test(message)

    lastError = new Error(error.message)

    if (attempt.name === 'with_log_index' && isSignatureMismatch) {
      continue
    }

    throw new Error(`credit_detected_deposit RPC failed: ${error.message}`)
  }

  throw new Error(
    `credit_detected_deposit RPC failed after trying fallback signatures: ${lastError?.message ?? 'unknown error'}`,
  )
}

// ---------------------------------------------------------------------------
// Main export — scanForDeposits
// ---------------------------------------------------------------------------

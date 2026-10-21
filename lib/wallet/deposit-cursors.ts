/**
 * Scan cursor storage for the deposit monitor.
 *
 * Cursors live in public.deposit_scan_cursors (migration 057). If that table
 * has not been created yet, cursors are kept in process memory so scanning
 * still works — it just restarts from the default lookback window after a
 * cold start.
 *
 * Server-only — never import on the client side.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

export type EvmCursorState = {
  /** Highest block that has been fully scanned. */
  lastBlock?: number
  /** Unscanned range left behind when the head jumped ahead (oldest block). */
  gapFrom?: number
  /** Unscanned range left behind when the head jumped ahead (newest block). */
  gapTo?: number
}

export type SolanaCursorState = {
  /** Newest processed signature per scanned account. */
  until?: Record<string, string>
}

export type CursorState = EvmCursorState & SolanaCursorState

const TABLE = 'deposit_scan_cursors'

const memoryCursors =
  (globalThis as typeof globalThis & { __amotcxDepositCursors?: Map<string, CursorState> })
    .__amotcxDepositCursors ?? new Map<string, CursorState>()

;(globalThis as typeof globalThis & { __amotcxDepositCursors?: Map<string, CursorState> })
  .__amotcxDepositCursors = memoryCursors

let tableMissing = false
let tableMissingLogged = false

function isMissingTableError(error: { code?: string; message?: string } | null) {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /deposit_scan_cursors|relation .* does not exist|could not find the table/i.test(error.message ?? '')
  )
}

function markTableMissing(error: { message?: string }) {
  tableMissing = true
  if (!tableMissingLogged) {
    tableMissingLogged = true
    console.warn(
      '[deposit-cursors] deposit_scan_cursors table not found; using in-memory cursors. Apply migration 057.',
      { error: error.message },
    )
  }
}

export async function loadCursors(
  adminSupabase: SupabaseClient,
  scopes: string[],
): Promise<Map<string, CursorState>> {
  const result = new Map<string, CursorState>()
  if (!scopes.length) return result

  if (!tableMissing) {
    const { data, error } = await adminSupabase
      .from(TABLE)
      .select('scope, state')
      .in('scope', scopes)

    if (error) {
      if (isMissingTableError(error)) {
        markTableMissing(error)
      } else {
        console.warn('[deposit-cursors] cursor load failed; falling back to memory', {
          error: error.message,
        })
      }
    } else {
      for (const row of (data ?? []) as Array<{ scope: string; state: CursorState | null }>) {
        result.set(row.scope, row.state ?? {})
      }
    }
  }

  for (const scope of scopes) {
    if (!result.has(scope) && memoryCursors.has(scope)) {
      result.set(scope, memoryCursors.get(scope) ?? {})
    }
  }

  return result
}

export async function saveCursor(
  adminSupabase: SupabaseClient,
  scope: string,
  state: CursorState,
) {
  memoryCursors.set(scope, state)
  if (tableMissing) return

  const { error } = await adminSupabase
    .from(TABLE)
    .upsert({ scope, state, updated_at: new Date().toISOString() }, { onConflict: 'scope' })

  if (error) {
    if (isMissingTableError(error)) {
      markTableMissing(error)
      return
    }
    console.warn('[deposit-cursors] cursor save failed', { scope, error: error.message })
  }
}

# AMOTCX Production Deposit Monitoring

## Architecture

```mermaid
flowchart TD
  User["User sends token"] --> Chain["Blockchain network"]
  Chain --> Provider["RPC/WebSocket provider"]
  Provider --> Worker["Deposit event monitor worker"]
  Worker --> Queue["Internal retry queue"]
  Queue --> Receipt["Fetch receipt over HTTP RPC"]
  Receipt --> Validate["Validate chain, contract, receiver, status, amount, confirmations"]
  Validate --> Idempotency["In-flight idempotency + database uniqueness"]
  Idempotency --> RPC["credit_detected_deposit RPC"]
  RPC --> Ledger["wallet_transactions + wallet_balances"]
  Ledger --> Realtime["Supabase realtime"]
  Realtime --> UI["Wallet UI updates"]
  Worker --> Health["platform_settings.deposit_monitor_health"]
  Health --> Admin["Admin System Health"]
  Worker --> Fallback["Existing scanForDeposits fallback"]
```

## Folder Structure

- `lib/wallet/deposit-monitor.ts`: existing polling scanner and credit helper. Business logic remains here.
- `lib/wallet/deposit-event-utils.ts`: pure parsing, confirmation, backoff, retry queue, dead-letter, and in-flight idempotency helpers.
- `lib/wallet/deposit-event-monitor.ts`: production WebSocket worker service, queue consumer, recovery scanner, Solana listener, and health snapshot publisher.
- `scripts/deposit-monitor-worker.ts`: long-running worker entrypoint.
- `app/api/admin/system-health/route.ts`: reads event monitor health from `platform_settings`.
- `app/admin/system-health/page.tsx`: shows WebSocket status, reconnects, queue, metrics, and last events.
- `components/wallet/wallet-page.tsx`: subscribes to wallet realtime updates and removes the 3-second scan loop.
- `tests/deposit-event-utils.test.ts`: unit coverage for event parsing, idempotency, confirmations, and batch volume.

## Event Flow

```mermaid
flowchart TD
  Event["eth_subscribe Transfer log"] --> Queue["Enqueue tx hash"]
  Queue --> QuickParse["Parse token + receiver topic"]
  QuickParse --> Receipt["Fetch eth_getTransactionReceipt"]
  Receipt --> Status{"status == 0x1?"}
  Status -- No --> Reject["Reject failed tx"]
  Status -- Yes --> Confirm["Wait required confirmations"]
  Confirm --> Logs["Parse receipt logs"]
  Logs --> Match{"Known wallet + correct token?"}
  Match -- No --> Ignore["Ignore"]
  Match -- Yes --> Credit["credit_detected_deposit"]
  Credit --> Duplicate{"Already processed?"}
  Duplicate -- Yes --> DoneDup["Ignore duplicate"]
  Duplicate -- No --> Done["Wallet credited + realtime UI update"]
  Queue --> Retry["Retry transient failures"]
  Retry --> DLQ["Dead letter after max attempts"]
```

## Sequence

```mermaid
sequenceDiagram
  participant U as User
  participant C as Chain
  participant W as Worker
  participant R as HTTP RPC
  participant DB as Supabase
  participant UI as Wallet UI

  U->>C: Send supported token
  C-->>W: WebSocket log event
  W->>W: Enqueue event
  W->>R: Fetch receipt
  W->>R: Fetch latest block until confirmations
  W->>W: Verify token, chain, receiver, status, amount
  W->>DB: credit_detected_deposit(...)
  DB-->>W: true or false duplicate
  DB-->>UI: realtime wallet_transactions / wallet_balances
  UI->>DB: Reload wallet overview
```

## Deployment Notes

Run the worker as a persistent production process, separate from Next.js:

```bash
pnpm run deposit:monitor
```

Required environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `QUICKNODE_BSC_WS_URL` or `BSC_WS_URL`
- `QUICKNODE_ETH_WS_URL` or `ETH_WS_URL`
- `BASE_WS_URL`
- `SOLANA_WS_URL`
- Existing HTTP RPC variables: `QUICKNODE_BSC_URL`, `QUICKNODE_ETH_URL`, `BASE_RPC_URL`
- Existing token variables: `BEP20_USDT_CONTRACT`, `ERC20_USDT_CONTRACT`, `BASE_USDC_CONTRACT`
- `TRONGRID_API_KEY` for TRON fallback listener

Optional tuning:

- `DEPOSIT_MONITOR_ADDRESS_BATCH_SIZE`
- `DEPOSIT_MONITOR_HEARTBEAT_MS`
- `DEPOSIT_MONITOR_FALLBACK_INTERVAL_MS`
- `DEPOSIT_MONITOR_HEALTH_PUBLISH_MS`
- `DEPOSIT_MONITOR_QUEUE_CONCURRENCY`
- `DEPOSIT_MONITOR_QUEUE_MAX_ATTEMPTS`
- `DEPOSIT_REQUIRED_CONFIRMATIONS`
- `BEP20_REQUIRED_CONFIRMATIONS`
- `ERC20_REQUIRED_CONFIRMATIONS`
- `BASE_REQUIRED_CONFIRMATIONS`
- `WALLET_OVERVIEW_ENABLE_SCAN_FALLBACK=true` only during emergency rollback.

Where to get manual envs:

- BSC WebSocket/HTTP: Alchemy BNB Smart Chain, QuickNode BSC, Blast, or another paid BSC provider. Prefer dedicated production keys, not public endpoints.
- Ethereum WebSocket/HTTP: Alchemy Ethereum Mainnet or QuickNode Ethereum Mainnet.
- Base WebSocket/HTTP: Alchemy Base Mainnet or QuickNode Base Mainnet.
- Solana WebSocket/HTTP: Helius, QuickNode Solana, Triton, or a dedicated `wss://` endpoint from your Solana RPC provider.
- TRON: TronGrid API key from the TronGrid dashboard.
- Supabase service role: Supabase project settings -> API -> service role key. Keep it server-only.

## Rollback

1. Stop the worker process.
2. Set `WALLET_OVERVIEW_ENABLE_SCAN_FALLBACK=true`.
3. Keep `/api/wallet/refresh-balances` and `/api/wallet/detect-deposits` running as before.
4. Revert the worker deployment only; no database rollback is required.

## Monitoring Guide

Open Admin -> System Health -> Deposit Event Monitor.

Watch:

- WebSocket status per chain.
- Last heartbeat.
- Last event.
- Last deposit.
- RPC latency.
- Current block.
- Reconnect count.
- Failed reconnects.
- Events received.
- Deposits credited.
- Pending confirmations.
- Processing queue.
- Dead letter queue size.
- Retry count.
- Failed deposits.
- Verification failures.
- Fallback active/inactive.
- Last processed tx.

## Security Review

- WebSocket payloads are never trusted as final.
- Every EVM event fetches and verifies the full receipt.
- The worker verifies token contract, receiver address, tx status, amount, decimals, network, and confirmations.
- Duplicate events are suppressed in memory and finally protected by `credit_detected_deposit`.
- Crediting still uses the existing database function, ledger tables, balance row locks, and unique tx handling.
- TRON does not reuse EVM logic.
- Worker startup and reconnect perform recovery scans so events observed before a crash/restart are not lost.
- Queue retry handles transient RPC/provider failures before dead-lettering.

## Performance Comparison

Before:

- Browser and cron paths repeatedly scanned RPC endpoints.
- Idle accounts still consumed RPC quota.
- Detection latency depended on scan interval.

After:

- EVM detection is pushed by WebSocket events.
- Solana account changes are pushed by WebSocket account subscriptions and verified through the existing Solana scanner.
- Idle RPC usage is limited to heartbeat and confirmation checks.
- Polling remains only as backup during disconnects or missing provider WebSockets.
- Wallet UI updates through realtime database events instead of scan loops.

## Production Checklist

- `pnpm run build`
- `pnpm run lint`
- `pnpm run typecheck`
- `pnpm run test:deposit-monitor`
- Start one worker per environment.
- Confirm `deposit_monitor_health` updates in `platform_settings`.
- Confirm admin health shows connected chains.
- Test duplicate tx replay.
- Test WebSocket disconnect and reconnect.
- Test fallback scanner by temporarily removing a WS URL.
- Test one real low-value deposit on BEP20, Base, ERC20, and TRON.

## Risks

- Some RPC providers limit topic OR-list size; lower `DEPOSIT_MONITOR_ADDRESS_BATCH_SIZE` if subscriptions fail.
- If WebSocket URLs are missing, the worker intentionally falls back to scanning.
- Existing DB uniqueness is `(tx_hash, network)`, preserving current behavior. A single transaction containing deposits for multiple users on the same network remains constrained by existing ledger rules.
- Supabase realtime must be enabled for instant UI updates; the UI still has slow refresh fallback.

## Future Improvements

- Add a dedicated durable queue for confirmation waits.
- Store per-chain worker heartbeats in a dedicated table.
- Add provider-specific managed webhooks for Alchemy/QuickNode as a second event source.
- Add provider-specific Solana enhanced webhooks as a second event source.
- Add Telegram/admin notifications for monitor failures.

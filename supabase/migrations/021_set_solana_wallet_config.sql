-- Configure the official AMOTCX Solana USDT deposit wallet.
-- Run this after 018_add_solana_wallet_network.sql if the wallets row already exists.

insert into public.platform_settings (key, value)
values (
  'wallets',
  '{
    "sol": {
      "address": "6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ",
      "qr": "/wallet/qr-sol.png"
    }
  }'::jsonb
)
on conflict (key) do update
set
  value = case
    when jsonb_typeof(platform_settings.value) = 'object'
      then jsonb_set(
        platform_settings.value,
        '{sol}',
        '{"address":"6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ","qr":"/wallet/qr-sol.png"}'::jsonb,
        true
      )
    else excluded.value
  end,
  updated_at = now();

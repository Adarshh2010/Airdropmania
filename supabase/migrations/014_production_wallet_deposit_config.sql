-- Production AMOTCX deposit wallet configuration.
-- The application reads this single settings row for wallet UI and deposit verification.

insert into public.platform_settings (key, value)
values (
  'wallets',
  '{
    "trc20": {
      "address": "TMYXpsUBWPZEYQprQeRUbzp3oDdLS1HHqd",
      "qr": "/wallet/qr-trc20.png"
    },
    "bep20": {
      "address": "0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0",
      "qr": "/wallet/qr-bep20.png"
    },
    "erc20": {
      "address": "0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0",
      "qr": "/wallet/qr-erc20.png"
    },
    "sol": {
      "address": "",
      "qr": ""
    }
  }'::jsonb
)
on conflict (key) do update
set
  value = excluded.value,
  updated_at = now();

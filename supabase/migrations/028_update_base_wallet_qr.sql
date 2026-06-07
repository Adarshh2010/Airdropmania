-- Point existing Base USDC wallet settings to the dedicated Base QR asset.

update public.platform_settings
set
  value = jsonb_set(
    case
      when jsonb_typeof(coalesce(value, '{}'::jsonb)->'base') = 'object'
        then coalesce(value, '{}'::jsonb)
      else jsonb_set(
        coalesce(value, '{}'::jsonb),
        '{base}',
        '{"address":"0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0","qr":"/wallet/qr-base.png"}'::jsonb,
        true
      )
    end,
    '{base,qr}',
    '"/wallet/qr-base.png"'::jsonb,
    true
  ),
  updated_at = now()
where key = 'wallets';

import { APP_ROUTES, MARKETING_BASE_URL } from '../../domain'
import {
  SUPPORT_EMAIL,
  TELEGRAM_SUPPORT_URL,
  WHATSAPP_SUPPORT_URL,
} from '../../support-links'

export type EmailDataRow = {
  label: string
  value: string | number | null | undefined
}

export type TransactionalEmailLayoutInput = {
  preheader: string
  greeting: string
  title: string
  description: string
  data?: EmailDataRow[]
  ctaLabel?: string
  ctaUrl?: string
  securityNotice?: string
}

export function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function renderDataRows(rows: EmailDataRow[] = []) {
  const visibleRows = rows.filter(
    (row) => row.value !== undefined && row.value !== null && row.value !== '',
  )
  if (!visibleRows.length) return ''

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0;border-collapse:separate;border-spacing:0;border:1px solid rgba(148,163,184,0.22);border-radius:20px;overflow:hidden;background:#111a24">
      ${visibleRows
        .map(
          (row, index) => `
            <tr>
              <td style="padding:${index === 0 ? '18px' : '14px 18px'};border-top:${index === 0 ? '0' : '1px solid rgba(148,163,184,0.16)'};color:#91a1b2;font-family:Inter,Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${escapeHtml(row.label)}</td>
              <td align="right" style="padding:${index === 0 ? '18px' : '14px 18px'};border-top:${index === 0 ? '0' : '1px solid rgba(148,163,184,0.16)'};color:#f8fafc;font-family:Inter,Arial,sans-serif;font-size:14px;font-weight:700">${escapeHtml(row.value)}</td>
            </tr>
          `,
        )
        .join('')}
    </table>
  `
}

function renderCta(label?: string, url?: string) {
  if (!label || !url) return ''
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px">
      <tr>
        <td bgcolor="#1f6b4d" style="border-radius:14px">
          <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 22px;border-radius:14px;background:#1f6b4d;color:#ffffff;font-family:Inter,Arial,sans-serif;font-size:14px;font-weight:800;text-decoration:none">
            ${escapeHtml(label)}
          </a>
        </td>
      </tr>
    </table>
  `
}

export function renderTransactionalEmail(input: TransactionalEmailLayoutInput) {
  const securityNotice =
    input.securityNotice ||
    'AMOTCX will never ask for your password, private keys, seed phrase, or OTP over email, Telegram, or WhatsApp.'

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="dark light">
    <meta name="supported-color-schemes" content="dark light">
    <title>${escapeHtml(input.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#071018;color:#e5edf5">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(input.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#071018;border-collapse:collapse">
      <tr>
        <td align="center" style="padding:32px 14px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;border-collapse:collapse">
            <tr>
              <td style="padding:0 0 18px">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" valign="middle" style="width:42px;height:42px;border-radius:14px;background:#1f6b4d;color:#ffffff;font-family:Inter,Arial,sans-serif;font-size:20px;font-weight:900">A</td>
                    <td style="padding-left:12px;color:#f8fafc;font-family:Inter,Arial,sans-serif;font-size:20px;font-weight:900;letter-spacing:.02em">AMOTCX</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="border:1px solid rgba(148,163,184,0.20);border-radius:28px;background:#0b141d;padding:34px 28px;box-shadow:0 24px 70px rgba(0,0,0,0.28)">
                <p style="margin:0 0 12px;color:#88a094;font-family:Inter,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase">${escapeHtml(input.greeting)}</p>
                <h1 style="margin:0 0 14px;color:#f8fafc;font-family:Inter,Arial,sans-serif;font-size:30px;line-height:1.15;font-weight:900;letter-spacing:-.03em">${escapeHtml(input.title)}</h1>
                <p style="margin:0;color:#b8c4cf;font-family:Inter,Arial,sans-serif;font-size:16px;line-height:1.7">${escapeHtml(input.description)}</p>
                ${renderDataRows(input.data)}
                ${renderCta(input.ctaLabel, input.ctaUrl)}
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;border-collapse:collapse">
                  <tr>
                    <td style="border-radius:18px;background:#0f1f2a;padding:16px 18px;border:1px solid rgba(31,107,77,0.28)">
                      <p style="margin:0;color:#d3e7dc;font-family:Inter,Arial,sans-serif;font-size:13px;line-height:1.65;font-weight:700">Security notice</p>
                      <p style="margin:6px 0 0;color:#9fb0bf;font-family:Inter,Arial,sans-serif;font-size:13px;line-height:1.65">${escapeHtml(securityNotice)}</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 8px 0;text-align:center">
                <p style="margin:0 0 10px;color:#8ea0af;font-family:Inter,Arial,sans-serif;font-size:13px;line-height:1.6">
                  Need help? <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#9ee0bd;text-decoration:none;font-weight:700">Email support</a>
                  · <a href="${escapeHtml(WHATSAPP_SUPPORT_URL)}" style="color:#9ee0bd;text-decoration:none;font-weight:700">WhatsApp</a>
                  · <a href="${escapeHtml(TELEGRAM_SUPPORT_URL)}" style="color:#9ee0bd;text-decoration:none;font-weight:700">Telegram</a>
                </p>
                <p style="margin:0;color:#64748b;font-family:Inter,Arial,sans-serif;font-size:12px;line-height:1.6">
                  <a href="${escapeHtml(APP_ROUTES.dashboard)}" style="color:#8ea0af;text-decoration:none">Dashboard</a>
                  · <a href="${escapeHtml(MARKETING_BASE_URL)}" style="color:#8ea0af;text-decoration:none">Website</a>
                </p>
                <p style="margin:12px 0 0;color:#536170;font-family:Inter,Arial,sans-serif;font-size:11px;line-height:1.6">
                  Copyright ${new Date().getFullYear()} AMOTCX. All rights reserved.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function renderPlainText(input: TransactionalEmailLayoutInput) {
  const rows = (input.data ?? [])
    .filter((row) => row.value !== undefined && row.value !== null && row.value !== '')
    .map((row) => `${row.label}: ${row.value}`)
    .join('\n')

  return [
    input.title,
    '',
    input.description,
    rows ? `\n${rows}` : '',
    input.ctaUrl ? `\n${input.ctaLabel ?? 'Open AMOTCX'}: ${input.ctaUrl}` : '',
    '',
    'Security notice:',
    input.securityNotice ||
      'AMOTCX will never ask for your password, private keys, seed phrase, or OTP.',
    '',
    `Support: ${SUPPORT_EMAIL}`,
    `Website: ${MARKETING_BASE_URL}`,
  ]
    .filter(Boolean)
    .join('\n')
}

import { formatInr } from '@/lib/db/format'

export type SwpEmailKind =
  | 'upcoming'
  | 'processing'
  | 'completed'
  | 'insufficient_balance'

export type SwpEmailInput = {
  to: string
  kind: SwpEmailKind
  amount: number
  executionDate?: string | null
  orderId?: string | null
}

const subjects: Record<SwpEmailKind, string> = {
  upcoming: 'Upcoming AMOTCX Withdrawal',
  processing: 'AMOTCX Withdrawal Processing',
  completed: 'AMOTCX Withdrawal Created',
  insufficient_balance: 'AMOTCX Withdrawal Needs Funds',
}

function formatDate(value?: string | null) {
  if (!value) return 'your scheduled date'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function bodyCopy(input: SwpEmailInput) {
  const amount = formatInr(input.amount)
  const date = formatDate(input.executionDate)

  if (input.kind === 'upcoming') {
    return {
      title: 'Upcoming withdrawal',
      lines: [
        `Your ${amount} Smart Withdrawal Plan is scheduled for ${date}.`,
        'No action is needed if your wallet balance is available.',
      ],
    }
  }

  if (input.kind === 'processing') {
    return {
      title: 'Withdrawal processing',
      lines: [
        `Your ${amount} scheduled withdrawal is now being processed.`,
        'We will notify you when the order is ready.',
      ],
    }
  }

  if (input.kind === 'completed') {
    return {
      title: 'Withdrawal created',
      lines: [
        `Your ${amount} withdrawal order has been created.`,
        input.orderId
          ? `Reference: ${input.orderId.slice(0, 8).toUpperCase()}`
          : 'You can track it in AMOTCX.',
      ],
    }
  }

  return {
    title: 'Balance required',
    lines: [
      `Your ${amount} scheduled withdrawal could not run.`,
      'Add funds to your AMOTCX wallet before the next execution date.',
    ],
  }
}

function renderHtml(input: SwpEmailInput) {
  const copy = bodyCopy(input)
  const lines = copy.lines
    .map((line) => `<p style="margin:0 0 12px;color:#475569;font-size:15px;line-height:1.6">${line}</p>`)
    .join('')

  return `
    <div style="margin:0;padding:0;background:#f6f7f8;font-family:Inter,Arial,sans-serif">
      <div style="max-width:560px;margin:0 auto;padding:32px 18px">
        <div style="border:1px solid #e2e8f0;border-radius:24px;background:#ffffff;padding:28px;box-shadow:0 18px 60px rgba(15,23,42,0.08)">
          <div style="display:inline-flex;align-items:center;gap:10px;margin-bottom:26px">
            <div style="width:38px;height:38px;border-radius:13px;background:#1f4f3b;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:700">A</div>
            <strong style="font-size:18px;color:#0f172a">AMOTCX</strong>
          </div>
          <h1 style="margin:0 0 14px;color:#0f172a;font-size:26px;line-height:1.2">${copy.title}</h1>
          ${lines}
          <div style="margin-top:24px;padding-top:18px;border-top:1px solid #e2e8f0">
            <p style="margin:0;color:#64748b;font-size:13px;line-height:1.6">AMOTCX Security Team</p>
          </div>
        </div>
      </div>
    </div>
  `
}

export async function sendSwpEmail(input: SwpEmailInput) {
  const apiKey = process.env.RESEND_API_KEY
  const from =
    process.env.SWP_EMAIL_FROM ||
    process.env.EMAIL_FROM ||
    'AMOTCX <support@amotcx.com>'

  if (!apiKey) {
    return { sent: false, skipped: true, reason: 'RESEND_API_KEY not configured' }
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: input.to,
      subject: subjects[input.kind],
      html: renderHtml(input),
    }),
  })

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(text || 'Failed to send SWP email')
  }

  const data = await response.json().catch(() => ({}))
  return { sent: true, skipped: false, data }
}

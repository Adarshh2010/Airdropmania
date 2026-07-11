export type ResendSendEmailInput = {
  to: string
  subject: string
  html: string
  text?: string
}

export type ResendSendEmailResult =
  | { sent: true; skipped: false; data: unknown }
  | { sent: false; skipped: true; reason: string }

export function getTransactionalEmailFrom() {
  return (
    process.env.TRANSACTIONAL_EMAIL_FROM ||
    process.env.SWP_EMAIL_FROM ||
    process.env.EMAIL_FROM ||
    'AMOTCX <adarshupadhyay2955@gmail.com>'
  )
}

export async function sendResendEmail(
  input: ResendSendEmailInput,
): Promise<ResendSendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY

  if (!apiKey) {
    return {
      sent: false,
      skipped: true,
      reason: 'RESEND_API_KEY not configured',
    }
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: getTransactionalEmailFrom(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  })

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(text || `Resend email failed with HTTP ${response.status}`)
  }

  return {
    sent: true,
    skipped: false,
    data: await response.json().catch(() => ({})),
  }
}

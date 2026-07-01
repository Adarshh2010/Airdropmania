import {
  renderPlainText,
  renderTransactionalEmail,
  type TransactionalEmailLayoutInput,
} from './components/layout'
import { sendResendEmail, type ResendSendEmailResult } from './resend'

export type SendTransactionalEmailInput = TransactionalEmailLayoutInput & {
  to: string
  subject: string
}

export async function sendTransactionalEmail(
  input: SendTransactionalEmailInput,
): Promise<ResendSendEmailResult> {
  return sendResendEmail({
    to: input.to,
    subject: input.subject,
    html: renderTransactionalEmail(input),
    text: renderPlainText(input),
  })
}

export function sendTransactionalEmailSafely(
  event: string,
  input: SendTransactionalEmailInput,
) {
  return sendTransactionalEmail(input)
    .then((result) => {
      if (result.skipped) {
        console.warn('[email] transactional email skipped', {
          event,
          to: input.to,
          reason: result.reason,
        })
      }
    })
    .catch((error) => {
      console.error('[email] transactional email failed', {
        event,
        to: input.to,
        error: error instanceof Error ? error.message : String(error),
      })
    })
}

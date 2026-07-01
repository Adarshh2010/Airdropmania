import { formatInr } from '../db/format'
import { APP_ROUTES } from '../domain'
import { sendTransactionalEmail } from './send-email'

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

function renderEmail(input: SwpEmailInput) {
  const copy = bodyCopy(input)
  return {
    preheader: copy.lines[0] ?? copy.title,
    greeting: 'Hi there',
    title: copy.title,
    description: copy.lines.join(' '),
    data: [
      { label: 'Amount', value: formatInr(input.amount) },
      { label: 'Execution date', value: formatDate(input.executionDate) },
      { label: 'Reference', value: input.orderId?.slice(0, 8).toUpperCase() },
    ],
    ctaLabel: 'Open AMOTCX',
    ctaUrl: APP_ROUTES.transactions,
  }
}

export async function sendSwpEmail(input: SwpEmailInput) {
  return sendTransactionalEmail({
    to: input.to,
    subject: subjects[input.kind],
    ...renderEmail(input),
  })
}

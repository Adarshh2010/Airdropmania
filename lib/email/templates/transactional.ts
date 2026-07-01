import { APP_ROUTES } from '../../domain'
import { formatDateTime, formatInr, formatUsd, formatUsdt, networkLabel, paymentLabel } from '../../db/format'
import type { EmailDataRow, TransactionalEmailLayoutInput } from '../components/layout'

type BaseTemplateInput = {
  name?: string | null
}

export type WelcomeEmailInput = BaseTemplateInput & {
  email: string
}

export type DepositCreditedEmailInput = BaseTemplateInput & {
  amount: number
  asset: string
  network: string
  txHash?: string | null
  balance?: number | null
  creditedAt?: string | null
}

export type WithdrawalEmailInput = BaseTemplateInput & {
  orderId: string
  usdtAmount: number
  inrAmount: number
  rate: number
  paymentMode: string
  status?: string | null
  createdAt?: string | null
  completedAt?: string | null
}

export type KycEmailInput = BaseTemplateInput & {
  reviewedAt?: string | null
  rejectionReason?: string | null
}

export type ReferralRewardEmailInput = BaseTemplateInput & {
  amount: number
  balanceAfter?: number | null
  payoutRequestId?: string | null
}

function greeting(name?: string | null) {
  const first = name?.trim().split(/\s+/)[0]
  return first ? `Hi ${first}` : 'Hi there'
}

function orderDisplayId(id: string, date?: string | null) {
  const year = date ? new Date(date).getFullYear() : new Date().getFullYear()
  return `TXN-${year}-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`
}

function dateRow(label: string, value?: string | null): EmailDataRow | null {
  if (!value) return null
  return { label, value: formatDateTime(value) }
}

function compactHash(value?: string | null) {
  if (!value) return undefined
  if (value.length <= 18) return value
  return `${value.slice(0, 10)}...${value.slice(-6)}`
}

export function welcomeTemplate(input: WelcomeEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'Welcome to AMOTCX',
    preheader: 'Your AMOTCX account is ready.',
    greeting: greeting(input.name),
    title: 'Welcome to AMOTCX',
    description:
      'Your secure Web3 trading wallet is ready. You can deposit supported assets, monitor your wallet, and create payout orders from your dashboard.',
    data: [
      { label: 'Account', value: input.email },
      { label: 'Status', value: 'Active' },
    ],
    ctaLabel: 'Open Dashboard',
    ctaUrl: APP_ROUTES.dashboard,
  }
}

export function depositCreditedTemplate(input: DepositCreditedEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  const asset = input.asset || 'USDT'
  return {
    subject: `${asset} deposit credited`,
    preheader: `${formatUsdt(input.amount)} credited to your AMOTCX wallet.`,
    greeting: greeting(input.name),
    title: 'Deposit credited',
    description:
      'Your blockchain deposit has been verified and credited to your AMOTCX wallet balance.',
    data: [
      { label: 'Amount', value: `${input.amount.toLocaleString('en-IN', { maximumFractionDigits: 6 })} ${asset}` },
      { label: 'Network', value: networkLabel(input.network) },
      { label: 'Transaction', value: compactHash(input.txHash) },
      input.balance === undefined || input.balance === null
        ? null
        : { label: 'Wallet balance', value: formatUsd(input.balance) },
      dateRow('Credited', input.creditedAt),
    ].filter(Boolean) as EmailDataRow[],
    ctaLabel: 'View Wallet',
    ctaUrl: APP_ROUTES.wallet,
  }
}

export function withdrawalRequestTemplate(input: WithdrawalEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'Withdrawal request received',
    preheader: `Your ${formatUsdt(input.usdtAmount)} withdrawal request was received.`,
    greeting: greeting(input.name),
    title: 'Withdrawal request received',
    description:
      'Your wallet balance has been debited and your payout request is now in the AMOTCX processing queue.',
    data: [
      { label: 'Order ID', value: orderDisplayId(input.orderId, input.createdAt) },
      { label: 'Wallet debit', value: formatUsdt(input.usdtAmount) },
      { label: 'INR payout', value: formatInr(input.inrAmount) },
      { label: 'Rate', value: formatInr(input.rate) },
      { label: 'Payment method', value: paymentLabel(input.paymentMode) },
      { label: 'Status', value: input.status ?? 'Processing' },
      dateRow('Created', input.createdAt),
    ].filter(Boolean) as EmailDataRow[],
    ctaLabel: 'Track Order',
    ctaUrl: APP_ROUTES.transactions,
  }
}

export function withdrawalCompletedTemplate(input: WithdrawalEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'Withdrawal completed',
    preheader: `Your ${formatInr(input.inrAmount)} payout is complete.`,
    greeting: greeting(input.name),
    title: 'Withdrawal completed',
    description:
      'Your AMOTCX withdrawal has been completed. The payout has been marked as settled by the operations team.',
    data: [
      { label: 'Order ID', value: orderDisplayId(input.orderId, input.createdAt) },
      { label: 'Wallet debit', value: formatUsdt(input.usdtAmount) },
      { label: 'INR payout', value: formatInr(input.inrAmount) },
      { label: 'Payment method', value: paymentLabel(input.paymentMode) },
      { label: 'Status', value: 'Completed' },
      dateRow('Completed', input.completedAt ?? input.createdAt),
    ].filter(Boolean) as EmailDataRow[],
    ctaLabel: 'View History',
    ctaUrl: APP_ROUTES.transactions,
  }
}

export function kycApprovedTemplate(input: KycEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'KYC approved',
    preheader: 'Your AMOTCX KYC review is approved.',
    greeting: greeting(input.name),
    title: 'KYC approved',
    description:
      'Your identity verification has been approved. Higher wallet withdrawal limits are now available on your account.',
    data: [
      { label: 'Status', value: 'Approved' },
      dateRow('Reviewed', input.reviewedAt),
    ].filter(Boolean) as EmailDataRow[],
    ctaLabel: 'Open Wallet',
    ctaUrl: APP_ROUTES.wallet,
  }
}

export function kycRejectedTemplate(input: KycEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'KYC review update',
    preheader: 'Your AMOTCX KYC review needs attention.',
    greeting: greeting(input.name),
    title: 'KYC needs attention',
    description:
      'We could not approve your KYC submission. Please review the reason below and submit your document again.',
    data: [
      { label: 'Status', value: 'Rejected' },
      { label: 'Reason', value: input.rejectionReason || 'Document could not be verified' },
      dateRow('Reviewed', input.reviewedAt),
    ].filter(Boolean) as EmailDataRow[],
    ctaLabel: 'Update KYC',
    ctaUrl: APP_ROUTES.profile,
  }
}

export function referralRewardTemplate(input: ReferralRewardEmailInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'Referral reward credited',
    preheader: `${formatUsd(input.amount)} referral reward was credited to your wallet.`,
    greeting: greeting(input.name),
    title: 'Referral reward credited',
    description:
      'Your eligible referral rewards have been credited to your AMOTCX wallet balance.',
    data: [
      { label: 'Reward', value: formatUsd(input.amount) },
      input.balanceAfter === undefined || input.balanceAfter === null
        ? null
        : { label: 'Wallet balance', value: formatUsd(input.balanceAfter) },
      { label: 'Reference', value: input.payoutRequestId?.slice(0, 8).toUpperCase() },
    ].filter(Boolean) as EmailDataRow[],
    ctaLabel: 'View Referrals',
    ctaUrl: APP_ROUTES.referrals,
  }
}

export function passwordChangedTemplate(input: BaseTemplateInput): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'Your AMOTCX password was changed',
    preheader: 'Your AMOTCX account password was updated.',
    greeting: greeting(input.name),
    title: 'Password changed',
    description:
      'Your AMOTCX account password was changed successfully. If this was not you, contact support immediately.',
    data: [
      { label: 'Status', value: 'Updated' },
      { label: 'Time', value: formatDateTime(new Date().toISOString()) },
    ],
    ctaLabel: 'Secure Account',
    ctaUrl: APP_ROUTES.profile,
  }
}

export function tradingThanksTemplate(input: BaseTemplateInput & { orderId: string }): TransactionalEmailLayoutInput & { subject: string } {
  return {
    subject: 'Thank you for trading with AMOTCX',
    preheader: 'Thanks for completing your AMOTCX withdrawal.',
    greeting: greeting(input.name),
    title: 'Thank you for trading with AMOTCX',
    description:
      'Your withdrawal is complete. If AMOTCX helped you trade smoothly, share it with friends or your trading community.',
    data: [
      { label: 'Order', value: input.orderId.replace(/-/g, '').slice(0, 8).toUpperCase() },
      { label: 'Status', value: 'Completed' },
    ],
    ctaLabel: 'Share AMOTCX',
    ctaUrl: APP_ROUTES.referrals,
  }
}

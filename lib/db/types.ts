export type OrderStatus =
  | 'draft'
  | 'awaiting_verification'
  | 'usdt_received'
  | 'inr_sent'
  | 'completed'
  | 'refund_support'
  | 'rejected'
  | 'expired'

export type KycStatus = 'none' | 'pending' | 'approved' | 'rejected'

export type Profile = {
  id: string
  email: string
  display_name: string | null
  full_name: string | null
  phone: string | null
  role: 'user' | 'admin'
  created_at: string
  kyc_status?: KycStatus
  kyc_document_url?: string | null
  kyc_submitted_at?: string | null
  kyc_reviewed_at?: string | null
  kyc_rejection_reason?: string | null
  referral_code?: string | null
  referred_by?: string | null
  referral_earnings?: number
  referral_claimed?: number
  total_referrals?: number
}

export type OrderRow = {
  id: string
  user_id: string
  network: string
  usdt_amount: number
  inr_amount: number
  rate: number
  payment_mode: string
  transaction_hash: string | null
  screenshot_url: string | null
  status: OrderStatus
  created_at: string
  updated_at?: string | null
  completed_at?: string | null
  rejected_at?: string | null
  expires_at?: string | null
  admin_notes?: string | null
  payment_snapshot?: PaymentSnapshot | null
}

export type WalletBalanceRow = {
  id: string
  user_id: string
  asset: 'USDT'
  available_balance: number
  created_at: string
  updated_at: string
}

export type WalletTransactionType =
  | 'deposit'
  | 'order_debit'
  | 'order_refund'
  | 'admin_adjustment'

export type WalletTransactionRow = {
  id: string
  user_id: string
  asset: 'USDT'
  network: string | null
  transaction_type: WalletTransactionType
  amount: number
  balance_after: number
  order_id: string | null
  deposit_request_id: string | null
  tx_hash: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type DepositRequestStatus = 'pending' | 'verified' | 'rejected'

export type DepositRequestRow = {
  id: string
  user_id: string
  asset: 'USDT'
  network: 'trc20' | 'bep20' | 'erc20' | 'sol' | 'base'
  tx_hash: string
  amount: number
  status: DepositRequestStatus
  verification: Record<string, unknown>
  rejection_reason: string | null
  created_at: string
  verified_at: string | null
  rejected_at: string | null
}

export type PaymentSnapshot = {
  method: 'cdm' | 'bank' | 'upi' | string
  bank_name?: string | null
  account_holder?: string | null
  account_number?: string | null
  ifsc?: string | null
  upi?: string | null
  upi_qr_url?: string | null
  source?: string | null
  swp_plan_id?: string | null
}

export type PaymentMethodRow = {
  id: string
  user_id: string
  type?: 'bank' | 'upi' | 'cdm' | null
  bank_name: string | null
  account_number: string | null
  ifsc: string | null
  upi_id: string | null
  upi_qr_url?: string | null
  account_holder: string | null
  created_at: string
}

export type UiTransaction = {
  id: string
  amount: string
  inr: string
  status: OrderStatus
  date: string
  chain: string
  txHash: string
  paymentMethod: string
  activeStep: number
}

export type DashboardStats = {
  totalVolume: number
  pendingCount: number
  completedCount: number
  currentRate: number
}

export type ReferralRewardStatus = 'pending' | 'approved' | 'claimed'

export type ReferralPayoutStatus = 'pending' | 'approved' | 'rejected' | 'paid'

export type ReferralRewardRow = {
  id: string
  referrer_id: string
  referred_user_id: string
  transaction_id: string
  reward_amount: number
  status: ReferralRewardStatus
  payout_request_id?: string | null
  created_at: string
}

export type ReferralPayoutRequestRow = {
  id: string
  user_id: string
  amount: number
  upi_id: string
  account_holder_name: string
  status: ReferralPayoutStatus
  created_at: string
  updated_at?: string
}

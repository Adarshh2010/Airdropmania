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
  full_name: string | null
  phone: string | null
  role: 'user' | 'admin'
  created_at: string
  kyc_status?: KycStatus
  kyc_document_url?: string | null
  kyc_submitted_at?: string | null
  kyc_reviewed_at?: string | null
  kyc_rejection_reason?: string | null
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
  expires_at?: string | null
  admin_notes?: string | null
}

export type PaymentMethodRow = {
  id: string
  user_id: string
  bank_name: string | null
  account_number: string | null
  ifsc: string | null
  upi_id: string | null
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

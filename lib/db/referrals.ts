import { createClient } from '@/lib/supabase/client'
import {
  REFERRAL_BASE_URL,
  REFERRAL_MINIMUM_CLAIM_USD,
  REFERRAL_MINIMUM_CLAIM_USD_LABEL,
  REFERRAL_RATE_PER_TRANSACTION,
} from '@/lib/referrals/config'
import type {
  Profile,
  ReferralPayoutRequestRow,
  ReferralPayoutStatus,
  ReferralRewardRow,
} from '@/lib/db/types'

type ReferralProfile = Pick<
  Profile,
  | 'id'
  | 'email'
  | 'full_name'
  | 'referral_code'
  | 'referral_earnings'
  | 'referral_claimed'
  | 'total_referrals'
>

export type ReferralDashboardData = {
  profile: ReferralProfile
  totalReferrals: number
  activeReferrals: number
  availableBalance: number
  claimedBalance: number
  lifetimeEarnings: number
  reservedBalance: number
  rewards: ReferralRewardRow[]
  payoutRequests: ReferralPayoutRequestRow[]
  referredUsers: Array<{
    id: string
    displayName: string
    referredVolume: number
    rewardStatus: string
    lastActivity: string | null
    generatedRewards: number
    joinedAt?: string | null
  }>
}

export type AdminReferralStats = {
  totalReferralUsers: number
  totalRewards: number
  pendingPayouts: number
  paidPayouts: number
}

export type AdminReferralPayout = ReferralPayoutRequestRow & {
  profiles: Pick<Profile, 'email' | 'full_name' | 'phone'> | null
}

export const referralConfig = {
  REFERRAL_BASE_URL,
  REFERRAL_RATE_PER_TRANSACTION,
  REFERRAL_MINIMUM_CLAIM_USD,
  REFERRAL_MINIMUM_CLAIM_USD_LABEL,
}

function firstProfile<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

function displayName(profile: Pick<Profile, 'email' | 'full_name'>) {
  const name = profile.full_name?.trim()
  if (name) return name
  const [local, domain] = profile.email.split('@')
  if (!domain) return local || 'Referral'
  return `${local.slice(0, 2)}•••@${domain}`
}

function referralRateForCount(count: number) {
  return count >= 6 ? 0.005 : REFERRAL_RATE_PER_TRANSACTION
}

function inferredVolumeFromRewards(rewardAmount: number, referralCount: number) {
  const rate = referralRateForCount(referralCount)
  return rate > 0 ? rewardAmount / rate : 0
}

export async function fetchReferralDashboard(
  userId: string,
): Promise<ReferralDashboardData> {
  try {
    const response = await fetch('/api/referrals/dashboard', {
      cache: 'no-store',
    })

    if (response.ok) {
      return (await response.json()) as ReferralDashboardData
    }
  } catch {
    // Fall back to direct client queries below for local environments.
  }

  const supabase = createClient()
  const [profileRes, rewardsRes, payoutsRes, referralsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, referral_code, referral_earnings, referral_claimed, total_referrals')
      .eq('id', userId)
      .single(),
    supabase
      .from('referral_rewards')
      .select('*')
      .eq('referrer_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('referral_payout_requests')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
    .from('profiles')
      .select('id, email, full_name, created_at')
      .eq('referred_by', userId)
      .order('created_at', { ascending: false }),
  ])

  if (profileRes.error) throw profileRes.error
  if (rewardsRes.error) throw rewardsRes.error
  if (payoutsRes.error) throw payoutsRes.error
  if (referralsRes.error) throw referralsRes.error

  const rewards = (rewardsRes.data ?? []) as ReferralRewardRow[]
  const payoutRequests = (payoutsRes.data ?? []) as ReferralPayoutRequestRow[]
  const referrals = (referralsRes.data ?? []) as Array<
    Pick<Profile, 'id' | 'email' | 'full_name' | 'created_at'>
  >
  const referredIds = referrals.map((referral) => referral.id)

  let orderRows: Array<{
    user_id: string
    usdt_amount: number | string
    created_at: string
    status: string
  }> = []

  if (referredIds.length) {
    const ordersRes = await supabase
      .from('orders')
      .select('user_id, usdt_amount, created_at, status')
      .in('user_id', referredIds)
      .in('status', ['inr_sent', 'completed'])

    if (ordersRes.error) throw ordersRes.error
    orderRows = ordersRes.data ?? []
  }

  const rewardsByUser = new Map<string, number>()
  for (const reward of rewards) {
    rewardsByUser.set(
      reward.referred_user_id,
      (rewardsByUser.get(reward.referred_user_id) ?? 0) +
        Number(reward.reward_amount),
    )
  }

  const signupReferralCount = Math.max(
    Number(profileRes.data.total_referrals ?? 0),
    referrals.length,
  )

  const referredUsers = referrals.map((referral) => {
    const completed = orderRows.filter((order) => order.user_id === referral.id)
    const directVolume = completed.reduce(
      (sum, order) => sum + Number(order.usdt_amount),
      0,
    )
    const generatedRewards = rewardsByUser.get(referral.id) ?? 0
    const referredVolume =
      directVolume > 0
        ? directVolume
        : inferredVolumeFromRewards(generatedRewards, signupReferralCount)
    const lastActivity = completed
      .map((order) => order.created_at)
      .sort()
      .at(-1) ?? null

    return {
      id: referral.id,
      displayName: displayName(referral),
      referredVolume,
      rewardStatus: completed.length ? 'Active' : 'Signup tracked',
      lastActivity,
      generatedRewards,
      joinedAt: referral.created_at,
    }
  })

  const availableBalance = rewards
    .filter((reward) => reward.status === 'pending' && !reward.payout_request_id)
    .reduce((sum, reward) => sum + Number(reward.reward_amount), 0)
  const reservedBalance = rewards
    .filter((reward) => reward.payout_request_id && reward.status !== 'claimed')
    .reduce((sum, reward) => sum + Number(reward.reward_amount), 0)
  const claimedBalance = Number(profileRes.data.referral_claimed ?? 0)
  const lifetimeEarnings = Number(profileRes.data.referral_earnings ?? 0)

  return {
    profile: profileRes.data as ReferralProfile,
    totalReferrals: signupReferralCount,
    activeReferrals: signupReferralCount,
    availableBalance,
    claimedBalance,
    lifetimeEarnings,
    reservedBalance,
    rewards,
    payoutRequests,
    referredUsers,
  }
}

export async function requestReferralPayout(input: {
  upiId: string
  accountHolderName: string
}) {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('request_referral_payout', {
    payout_upi_id: input.upiId,
    payout_account_holder_name: input.accountHolderName,
  })

  if (error) throw error
  return data as ReferralPayoutRequestRow
}

export async function attachReferralCodeForCurrentUser(referralCode: string) {
  const supabase = createClient()
  const { error } = await supabase.rpc('attach_referral_code_for_current_user', {
    input_referral_code: referralCode,
  })

  if (!error) return

  const response = await fetch('/api/referrals/attach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referral_code: referralCode }),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? error.message ?? 'Referral could not be attached.')
  }
}

export async function fetchAdminReferralData() {
  const supabase = createClient()
  const [usersRes, rewardsRes, payoutsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .not('referred_by', 'is', null),
    supabase.from('referral_rewards').select('reward_amount, status'),
    supabase
      .from('referral_payout_requests')
      .select('*, profiles (email, full_name, phone)')
      .order('created_at', { ascending: false }),
  ])

  if (usersRes.error) throw usersRes.error
  if (rewardsRes.error) throw rewardsRes.error
  if (payoutsRes.error) throw payoutsRes.error

  const rewards = (rewardsRes.data ?? []) as Array<{
    reward_amount: number | string
    status: string
  }>
  const payouts = (payoutsRes.data ?? []).map((payout) => ({
    ...payout,
    profiles: firstProfile(payout.profiles),
  })) as AdminReferralPayout[]

  return {
    stats: {
      totalReferralUsers: usersRes.count ?? 0,
      totalRewards: rewards.reduce(
        (sum, reward) => sum + Number(reward.reward_amount),
        0,
      ),
      pendingPayouts: payouts
        .filter((payout) => payout.status === 'pending')
        .reduce((sum, payout) => sum + Number(payout.amount), 0),
      paidPayouts: payouts
        .filter((payout) => payout.status === 'paid')
        .reduce((sum, payout) => sum + Number(payout.amount), 0),
    } satisfies AdminReferralStats,
    payouts,
  }
}

export async function updateAdminReferralPayout(
  requestId: string,
  status: Extract<ReferralPayoutStatus, 'approved' | 'rejected' | 'paid'>,
) {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('admin_update_referral_payout', {
    request_id: requestId,
    next_status: status,
  })

  if (error) throw error
  return data as ReferralPayoutRequestRow
}

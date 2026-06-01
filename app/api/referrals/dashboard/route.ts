import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import type {
  Profile,
  ReferralPayoutRequestRow,
  ReferralRewardRow,
} from '@/lib/db/types'
import { REFERRAL_RATE_PER_TRANSACTION } from '@/lib/referrals/config'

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

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const db = createOptionalServiceClient() ?? supabase

  const [profileRes, rewardsRes, payoutsRes, referralsRes] = await Promise.all([
    db
      .from('profiles')
      .select('id, email, full_name, referral_code, referral_earnings, referral_claimed, total_referrals')
      .eq('id', user.id)
      .single(),
    db
      .from('referral_rewards')
      .select('*')
      .eq('referrer_id', user.id)
      .order('created_at', { ascending: false }),
    db
      .from('referral_payout_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    db
      .from('profiles')
      .select('id, email, full_name, created_at')
      .eq('referred_by', user.id)
      .order('created_at', { ascending: false }),
  ])

  if (profileRes.error) {
    return NextResponse.json({ error: profileRes.error.message }, { status: 500 })
  }
  if (rewardsRes.error) {
    return NextResponse.json({ error: rewardsRes.error.message }, { status: 500 })
  }
  if (payoutsRes.error) {
    return NextResponse.json({ error: payoutsRes.error.message }, { status: 500 })
  }
  if (referralsRes.error) {
    return NextResponse.json({ error: referralsRes.error.message }, { status: 500 })
  }

  const profile = profileRes.data as ReferralProfile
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
    const ordersRes = await db
      .from('orders')
      .select('user_id, usdt_amount, created_at, status')
      .in('user_id', referredIds)
      .in('status', ['inr_sent', 'completed'])

    if (ordersRes.error) {
      return NextResponse.json({ error: ordersRes.error.message }, { status: 500 })
    }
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
    Number(profile.total_referrals ?? 0),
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
    const lastActivity =
      completed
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
    .filter(
      (reward) =>
        (reward.status === 'pending' || reward.status === 'approved') &&
        !reward.payout_request_id,
    )
    .reduce((sum, reward) => sum + Number(reward.reward_amount), 0)
  const reservedBalance = rewards
    .filter((reward) => reward.payout_request_id && reward.status !== 'claimed')
    .reduce((sum, reward) => sum + Number(reward.reward_amount), 0)
  const claimedBalance = Number(profile.referral_claimed ?? 0)
  const lifetimeEarnings = Number(profile.referral_earnings ?? 0)

  return NextResponse.json({
    profile,
    totalReferrals: signupReferralCount,
    activeReferrals: signupReferralCount,
    availableBalance,
    claimedBalance,
    lifetimeEarnings,
    reservedBalance,
    rewards,
    payoutRequests,
    referredUsers,
  })
}

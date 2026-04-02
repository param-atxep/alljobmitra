import { NextRequest, NextResponse } from 'next/server'
import { GrowthService } from '@/services/growth/growth.service'
import { logger } from '@/lib/logger'
import { authenticateRequest } from '@/lib/auth'

/**
 * GROWTH API ENDPOINTS
 * Referrals, incentives, loyalty program
 */

// POST /api/growth/referral-code - Generate referral code
export async function generateReferralCode(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { userType } = await req.json()

    const code = await GrowthService.generateReferralCode(user.id, userType)

    return NextResponse.json({
      success: true,
      referralCode: code.code,
      rewardAmount: code.rewardAmount,
      message: `Share code ${code.code} to earn ₹${code.rewardAmount}`,
    })
  } catch (error) {
    logger.error('Generate referral code failed', error)
    return NextResponse.json({ error: 'Failed to generate referral code' }, { status: 500 })
  }
}

// POST /api/growth/apply-referral - Apply referral code on signup
export async function applyReferralCode(req: NextRequest) {
  try {
    const { userId, referralCode } = await req.json()

    if (!userId || !referralCode) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const referral = await GrowthService.applyReferralCode(userId, referralCode)

    return NextResponse.json({
      success: true,
      referralId: referral.id,
      rewardAmount: referral.rewardAmount,
      message: `Welcome! You'll get ₹${referral.rewardAmount} after your first action.`,
    })
  } catch (error) {
    logger.error('Apply referral code failed', error)
    const errorMessage = (error as Error).message || 'Failed to apply referral code'
    return NextResponse.json({ error: errorMessage }, { status: 400 })
  }
}

// POST /api/growth/complete-referral - Mark referral as completed
export async function completeReferral(req: NextRequest) {
  try {
    const { referralId, refereeId } = await req.json()

    if (!referralId || !refereeId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const referral = await GrowthService.completeReferral(referralId, refereeId)

    return NextResponse.json({
      success: true,
      referral,
      message: `Referral completed! ₹${referral.rewardAmount} credited to your wallet.`,
    })
  } catch (error) {
    logger.error('Complete referral failed', error)
    return NextResponse.json({ error: 'Failed to complete referral' }, { status: 500 })
  }
}

// POST /api/growth/first-job-discount - Activate first job discount
export async function firstJobDiscount(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { discountAmount = 300 } = await req.json()

    const incentive = await GrowthService.activateFirstJobDiscount(user.id, discountAmount)

    return NextResponse.json({
      success: true,
      incentive,
      message: `Congrats! Get ₹${discountAmount} discount on your first job. Valid for 30 days.`,
    })
  } catch (error) {
    logger.error('First job discount activation failed', error)
    return NextResponse.json(
      { error: 'Failed to activate first job discount' },
      { status: 500 }
    )
  }
}

// POST /api/growth/worker-welcome-bonus - Activate worker welcome bonus
export async function workerWelcomeBonus(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { bonusAmount = 2000 } = await req.json()

    const incentive = await GrowthService.activateWorkerWelcomeBonus(user.id, bonusAmount)

    return NextResponse.json({
      success: true,
      incentive,
      message: `Amazing! Complete 5 jobs to earn ₹${bonusAmount} welcome bonus. Valid for 60 days.`,
    })
  } catch (error) {
    logger.error('Worker welcome bonus activation failed', error)
    return NextResponse.json(
      { error: 'Failed to activate worker welcome bonus' },
      { status: 500 }
    )
  }
}

// POST /api/growth/loyalty/points - Award loyalty points
export async function awardLoyaltyPoints(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { points, reason } = await req.json()

    if (!points || !reason) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const loyalty = await GrowthService.awardPoints(user.id, points, reason)

    return NextResponse.json({
      success: true,
      loyalty,
      message: `${points} points added! You now have ${loyalty.points} points (${loyalty.tier} tier).`,
    })
  } catch (error) {
    logger.error('Award loyalty points failed', error)
    return NextResponse.json({ error: 'Failed to award loyalty points' }, { status: 500 })
  }
}

// POST /api/growth/loyalty/redeem - Redeem loyalty points
export async function redeemLoyaltyPoints(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { points } = await req.json()

    if (!points) {
      return NextResponse.json({ error: 'Missing points value' }, { status: 400 })
    }

    const incentive = await GrowthService.redeemPoints(user.id, points)

    return NextResponse.json({
      success: true,
      incentive,
      message: `${points} points redeemed! Use code on your next booking for ₹${incentive.discountAmount} discount.`,
    })
  } catch (error) {
    logger.error('Redeem loyalty points failed', error)
    const errorMessage = (error as Error).message || 'Failed to redeem loyalty points'
    return NextResponse.json({ error: errorMessage }, { status: 400 })
  }
}

// GET /api/growth/metrics - Get growth metrics
export async function getGrowthMetrics(req: NextRequest) {
  try {
    // Optional: Check if admin
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { period = 'DAILY' } = Object.fromEntries(req.nextUrl.searchParams)

    const metrics = await GrowthService.getGrowthMetrics(
      period as 'DAILY' | 'WEEKLY' | 'MONTHLY'
    )

    return NextResponse.json({
      success: true,
      metrics,
      message: `Growth metrics for ${period}`,
    })
  } catch (error) {
    logger.error('Get growth metrics failed', error)
    return NextResponse.json({ error: 'Failed to get growth metrics' }, { status: 500 })
  }
}

/**
 * Route handlers for API routes
 */
export const growthRoutes = {
  'POST /api/growth/referral-code': generateReferralCode,
  'POST /api/growth/apply-referral': applyReferralCode,
  'POST /api/growth/complete-referral': completeReferral,
  'POST /api/growth/first-job-discount': firstJobDiscount,
  'POST /api/growth/worker-welcome-bonus': workerWelcomeBonus,
  'POST /api/growth/loyalty/points': awardLoyaltyPoints,
  'POST /api/growth/loyalty/redeem': redeemLoyaltyPoints,
  'GET /api/growth/metrics': getGrowthMetrics,
}

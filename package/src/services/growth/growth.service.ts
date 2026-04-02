import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * GROWTH ENGINE SERVICE
 * Viral mechanics: referrals, incentives, gamification
 */

export class GrowthService {
  /**
   * REFERRAL SYSTEM
   * Customer refers customer: ₹100
   * Worker refers worker: ₹500
   */
  static async generateReferralCode(userId: string, userType: 'CUSTOMER' | 'WORKER') {
    try {
      // Check if code already exists
      const existing = await prisma.referralCode.findUnique({
        where: { userId },
      })

      if (existing && !existing.isExpired) {
        return existing
      }

      // Generate unique code (USER_ID_RANDOM)
      const code = `${userId.substring(0, 8)}_${Math.random().toString(36).slice(2, 8)}`.toUpperCase()

      const referralCode = await prisma.referralCode.upsert({
        where: { userId },
        create: {
          userId,
          code,
          userType,
          rewardAmount: userType === 'WORKER' ? 500 : 100,
          isExpired: false,
        },
        update: {
          code,
          rewardAmount: userType === 'WORKER' ? 500 : 100,
          isExpired: false,
        },
      })

      logger.business('referral_code_generated', {
        userId,
        code,
        userType,
      })

      return referralCode
    } catch (error) {
      logger.error('Referral code generation failed', error)
      throw error
    }
  }

  /**
   * Apply referral code during signup
   */
  static async applyReferralCode(newUserId: string, referralCode: string) {
    try {
      // Find referral code
      const code = await prisma.referralCode.findUnique({
        where: { code: referralCode },
      })

      if (!code || code.isExpired) {
        throw new Error('Invalid or expired referral code')
      }

      // Create referral record
      const referral = await prisma.referral.create({
        data: {
          referrerId: code.userId,
          refereeId: newUserId,
          referralCode,
          rewardAmount: code.rewardAmount,
          status: 'ACTIVE',
        },
      })

      // Increment referrer's referral count
      await prisma.referralCode.update({
        where: { id: code.id },
        data: { successCount: { increment: 1 } },
      })

      logger.business('referral_applied', {
        referrerId: code.userId,
        refereeId: newUserId,
        rewardAmount: code.rewardAmount,
      })

      return referral
    } catch (error) {
      logger.error('Referral application failed', error)
      throw error
    }
  }

  /**
   * Complete referral (when referee completes first action)
   */
  static async completeReferral(referralId: string, refereeId: string) {
    try {
      const referral = await prisma.referral.update({
        where: { id: referralId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
        include: {
          referrer: true,
        },
      })

      // Credit referrer with reward
      await prisma.userWallet.upsert({
        where: { userId: referral.referrerId },
        create: {
          userId: referral.referrerId,
          balance: referral.rewardAmount,
          referralEarnings: referral.rewardAmount,
        },
        update: {
          balance: { increment: referral.rewardAmount },
          referralEarnings: { increment: referral.rewardAmount },
        },
      })

      // Create wallet transaction
      await prisma.walletTransaction.create({
        data: {
          userId: referral.referrerId,
          type: 'REFERRAL_REWARD',
          amount: referral.rewardAmount,
          description: `Referral reward for ${refereeId}`,
          status: 'COMPLETED',
        },
      })

      logger.business('referral_completed', {
        referrerId: referral.referrerId,
        refereeId,
        rewardAmount: referral.rewardAmount,
      })

      return referral
    } catch (error) {
      logger.error('Referral completion failed', error)
      throw error
    }
  }

  /**
   * INCENTIVE PROGRAMS
   * First job free, worker bonuses, etc.
   */
  static async activateFirstJobDiscount(
    userId: string,
    discountAmount: number = 300
  ) {
    try {
      const incentive = await prisma.userIncentive.create({
        data: {
          userId,
          type: 'FIRST_JOB_DISCOUNT',
          discountAmount,
          status: 'ACTIVE',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        },
      })

      logger.business('first_job_discount_activated', {
        userId,
        discountAmount,
      })

      return incentive
    } catch (error) {
      logger.error('First job discount activation failed', error)
      throw error
    }
  }

  /**
   * Worker welcome bonus
   */
  static async activateWorkerWelcomeBonus(workerId: string, bonusAmount: number = 2000) {
    try {
      const incentive = await prisma.workerIncentive.create({
        data: {
          workerId,
          type: 'WELCOME_BONUS',
          amount: bonusAmount,
          requiredJobs: 5,
          completedJobs: 0,
          status: 'ACTIVE',
          expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days
        },
      })

      logger.business('worker_welcome_bonus_activated', {
        workerId,
        bonusAmount,
      })

      return incentive
    } catch (error) {
      logger.error('Worker welcome bonus activation failed', error)
      throw error
    }
  }

  /**
   * Track incentive completion
   */
  static async progressIncentive(workerId: string, jobCompleted: boolean = true) {
    try {
      const incentives = await prisma.workerIncentive.findMany({
        where: {
          workerId,
          status: 'ACTIVE',
        },
      })

      for (const incentive of incentives) {
        if (jobCompleted) {
          const updated = await prisma.workerIncentive.update({
            where: { id: incentive.id },
            data: {
              completedJobs: { increment: 1 },
            },
          })

          // Check if completed
          if (
            updated.completedJobs >= updated.requiredJobs &&
            incentive.type === 'WELCOME_BONUS'
          ) {
            await markIncentiveCompleted(incentive.id, incentive.amount, workerId)
          }
        }
      }

      return true
    } catch (error) {
      logger.error('Incentive progress tracking failed', error)
      throw error
    }
  }

  /**
   * LOYALTY POINTS PROGRAM
   */
  static async awardPoints(userId: string, points: number, reason: string) {
    try {
      const loyalty = await prisma.loyaltyAccount.upsert({
        where: { userId },
        create: {
          userId,
          points,
          tier: 'BRONZE',
          totalPointsEarned: points,
        },
        update: {
          points: { increment: points },
          totalPointsEarned: { increment: points },
        },
      })

      // Create transaction record
      await prisma.pointsTransaction.create({
        data: {
          userId,
          points,
          type: 'EARNED',
          reason,
        },
      })

      // Update tier based on points
      const tier = this.calculateLoyaltyTier(loyalty.points)
      if (tier !== loyalty.tier) {
        await prisma.loyaltyAccount.update({
          where: { userId },
          data: { tier },
        })
      }

      logger.business('loyalty_points_awarded', {
        userId,
        points,
        reason,
      })

      return loyalty
    } catch (error) {
      logger.error('Points award failed', error)
      throw error
    }
  }

  /**
   * Redeem points for discount
   */
  static async redeemPoints(userId: string, points: number) {
    try {
      // Get loyalty account
      const loyalty = await prisma.loyaltyAccount.findUnique({
        where: { userId },
      })

      if (!loyalty || loyalty.points < points) {
        throw new Error('Insufficient points')
      }

      // Points = cash (1 point = ₹1)
      const discountAmount = points

      // Create user incentive
      const incentive = await prisma.userIncentive.create({
        data: {
          userId,
          type: 'LOYALTY_DISCOUNT',
          discountAmount,
          status: 'ACTIVE',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      })

      // Deduct points
      await prisma.loyaltyAccount.update({
        where: { userId },
        data: { points: { decrement: points } },
      })

      // Create transaction
      await prisma.pointsTransaction.create({
        data: {
          userId,
          points: -points,
          type: 'REDEEMED',
          reason: `Redeemed for ₹${discountAmount} discount`,
        },
      })

      logger.business('points_redeemed', {
        userId,
        points,
        discountAmount,
      })

      return incentive
    } catch (error) {
      logger.error('Points redemption failed', error)
      throw error
    }
  }

  /**
   * Calculate loyalty tier
   */
  private static calculateLoyaltyTier(
    points: number
  ): 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' {
    if (points >= 10000) return 'PLATINUM'
    if (points >= 5000) return 'GOLD'
    if (points >= 1000) return 'SILVER'
    return 'BRONZE'
  }

  /**
   * Get growth metrics
   */
  static async getGrowthMetrics(period: 'DAILY' | 'WEEKLY' | 'MONTHLY' = 'DAILY') {
    try {
      const days = period === 'DAILY' ? 1 : period === 'WEEKLY' ? 7 : 30
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

      // New user signups
      const newUsers = await prisma.user.count({
        where: { createdAt: { gte: startDate } },
      })

      // Referrals completed
      const referralsCompleted = await prisma.referral.count({
        where: {
          status: 'COMPLETED',
          completedAt: { gte: startDate },
        },
      })

      // Incentives distributed
      const incentivesCost = await prisma.userIncentive.aggregate({
        where: { createdAt: { gte: startDate } },
        _sum: { discountAmount: true },
      })

      // Loyalty points awarded
      const pointsAwarded = await prisma.pointsTransaction.aggregate({
        where: {
          type: 'EARNED',
          createdAt: { gte: startDate },
        },
        _sum: { points: true },
      })

      return {
        newUsers,
        referralsCompleted,
        incentivesCostRupees: incentivesCost._sum.discountAmount || 0,
        loyaltyPointsAwarded: pointsAwarded._sum.points || 0,
        referralVelocity: referralsCompleted / Math.max(newUsers, 1), // Viral coefficient
      }
    } catch (error) {
      logger.error('Growth metrics calculation failed', error)
      throw error
    }
  }
}

/**
 * Helper to mark incentive as completed
 */
async function markIncentiveCompleted(
  incentiveId: string,
  amount: number,
  workerId: string
) {
  try {
    await prisma.workerIncentive.update({
      where: { id: incentiveId },
      data: { status: 'COMPLETED' },
    })

    // Credit bonus to wallet
    await prisma.userWallet.upsert({
      where: { userId: workerId },
      create: {
        userId: workerId,
        balance: amount,
        incentiveEarnings: amount,
      },
      update: {
        balance: { increment: amount },
        incentiveEarnings: { increment: amount },
      },
    })
  } catch (error) {
    logger.error('Incentive completion marking failed', error)
  }
}

export default GrowthService

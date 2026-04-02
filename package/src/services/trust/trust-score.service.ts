import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * TRUST SCORE CALCULATION SERVICE
 * Algorithmic trust scoring (0-100) combining multiple factors
 * Used for: feature access, payment verification, priority in matching
 */

interface TrustFactors {
  identityVerification: number // 0-100
  ratingScore: number // 0-100
  completionRate: number // 0-100
  responseRate: number // 0-100
  cancellationRate: number // 0-100
  disputeHistory: number // 0-100
  accountAge: number // 0-100
}

interface TrustWeights {
  identityVerification: number
  ratingScore: number
  completionRate: number
  responseRate: number
  cancellationRate: number
  disputeHistory: number
  accountAge: number
}

export class TrustScoreService {
  // Default weights for trust calculation
  private static readonly DEFAULT_WEIGHTS: TrustWeights = {
    identityVerification: 0.25, // 25% - KYC most important
    ratingScore: 0.2, // 20% - Quality
    completionRate: 0.2, // 20% - Reliability
    responseRate: 0.1, // 10% - Responsiveness
    cancellationRate: 0.15, // 15% - Commitment
    disputeHistory: 0.05, // 5% - Complaints
    accountAge: 0.05, // 5% - History
  }

  /**
   * Calculate trust score for user
   */
  static async calculateTrustScore(userId: string): Promise<number> {
    try {
      const factors = await this.calculateFactors(userId)
      const score = this.computeWeightedScore(factors, this.DEFAULT_WEIGHTS)

      return Math.round(score)
    } catch (error) {
      logger.error('Trust score calculation failed', error)
      return 50 // Default neutral score on error
    }
  }

  /**
   * Calculate all trust factors for a user
   */
  private static async calculateFactors(userId: string): Promise<TrustFactors> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        createdAt: true,
        emailVerified: true,
        jobHistories: {
          select: {
            job: {
              select: {
                status: true,
              },
            },
          },
        },
      },
    })

    if (!user) {
      throw new Error('User not found')
    }

    // 1. Identity Verification Score (0-100)
    let identityVerification = 0
    if (user.emailVerified) identityVerification += 25
    
    const kyc = await prisma.user.findFirst({
      where: {
        id: userId,
        AND: [
          { aadhaarToken: { not: null } },
          { panToken: { not: null } },
        ],
      },
    })
    if (kyc) identityVerification += 50
    if (identityVerification > 100) identityVerification = 100

    // 2. Rating Score (0-100)
    const rating = await prisma.rating.findFirst({
      where: { workerId: userId },
      select: { averageRating: true },
    })
    const ratingScore = (rating?.averageRating || 0) * 20 // 5 stars = 100

    // 3. Completion Rate (0-100)
    const jobStats = await prisma.jobHistory.aggregate({
      where: { userId },
      _count: {
        id: true,
      },
    })

    const completedJobs = user.jobHistories?.filter(
      (jh) => jh.job.status === 'COMPLETED'
    ).length || 0
    const completionRate =
      jobStats._count.id > 0
        ? (completedJobs / jobStats._count.id) * 100
        : 50

    // 4. Response Rate (0-100)
    const acceptedRequests = await prisma.jobRequest.count({
      where: {
        workerId: userId,
        status: { in: ['ACCEPTED', 'COMPLETED'] },
      },
    })

    const totalRequests = await prisma.jobRequest.count({
      where: { workerId: userId },
    })

    const responseRate =
      totalRequests > 0 ? (acceptedRequests / totalRequests) * 100 : 50

    // 5. Cancellation Rate (0-100, inverted)
    const cancelledJobs = user.jobHistories?.filter(
      (jh) => jh.job.status === 'CANCELLED'
    ).length || 0

    const cancellationRate = Math.max(
      0,
      100 - (cancelledJobs / Math.max(jobStats._count.id, 1)) * 100
    )

    // 6. Dispute History (0-100, no disputes = 100)
    const disputes = await prisma.dispute.count({
      where: {
        OR: [
          { complainantId: userId },
          { respondentId: userId },
        ],
        status: 'OPEN',
      },
    })

    const disputeHistory = Math.max(0, 100 - disputes * 20)

    // 7. Account Age (0-100, older = higher)
    const ageInDays = (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24)
    const accountAge = Math.min(100, (ageInDays / 365) * 100) // 1 year = 100

    return {
      identityVerification,
      ratingScore,
      completionRate,
      responseRate,
      cancellationRate,
      disputeHistory,
      accountAge,
    }
  }

  /**
   * Compute weighted score
   */
  private static computeWeightedScore(
    factors: TrustFactors,
    weights: TrustWeights
  ): number {
    return (
      factors.identityVerification * weights.identityVerification +
      factors.ratingScore * weights.ratingScore +
      factors.completionRate * weights.completionRate +
      factors.responseRate * weights.responseRate +
      factors.cancellationRate * weights.cancellationRate +
      factors.disputeHistory * weights.disputeHistory +
      factors.accountAge * weights.accountAge
    )
  }

  /**
   * Update or create trust score record
   */
  static async updateTrustScore(userId: string): Promise<void> {
    try {
      const score = await this.calculateTrustScore(userId)
      const factors = await this.calculateFactors(userId)

      const eligibleForPremium = score > 70
      const hasNoComplaints = factors.disputeHistory >= 80
      const hasVerifiedIdentity = factors.identityVerification >= 75

      await prisma.trustScore.upsert({
        where: { userId },
        create: {
          userId,
          overallScore: score,
          identityVerification: factors.identityVerification,
          ratingScore: factors.ratingScore,
          completionRate: factors.completionRate,
          responseRate: factors.responseRate,
          cancellationRate: factors.cancellationRate,
          disputeHistory: factors.disputeHistory,
          accountAge: factors.accountAge,
          hasVerifiedIdentity,
          hasNoComplaints,
          isEligibleForPremium: eligibleForPremium,
        },
        update: {
          overallScore: score,
          identityVerification: factors.identityVerification,
          ratingScore: factors.ratingScore,
          completionRate: factors.completionRate,
          responseRate: factors.responseRate,
          cancellationRate: factors.cancellationRate,
          disputeHistory: factors.disputeHistory,
          accountAge: factors.accountAge,
          hasVerifiedIdentity,
          hasNoComplaints,
          isEligibleForPremium: eligibleForPremium,
        },
      })

      logger.info('Trust score updated', {
        userId,
        score,
        eligibleForPremium,
      })
    } catch (error) {
      logger.error('Failed to update trust score', error)
      throw error
    }
  }

  /**
   * Get trust score details
   */
  static async getTrustScore(userId: string) {
    try {
      const trustScore = await prisma.trustScore.findUnique({
        where: { userId },
      })

      if (!trustScore) {
        // Calculate if not found
        await this.updateTrustScore(userId)
        return await this.getTrustScore(userId)
      }

      return trustScore
    } catch (error) {
      logger.error('Failed to get trust score', error)
      throw error
    }
  }

  /**
   * Check if user is eligible for premium features
   */
  static async isEligibleForPremium(userId: string): Promise<boolean> {
    try {
      const trustScore = await prisma.trustScore.findUnique({
        where: { userId },
        select: { isEligibleForPremium: true },
      })

      return trustScore?.isEligibleForPremium ?? false
    } catch (error) {
      logger.error('Premium eligibility check failed', error)
      return false
    }
  }

  /**
   * Get trust score tier (for UI/UX)
   */
  static getTrustTier(score: number): string {
    if (score >= 90) return 'EXCELLENT'
    if (score >= 75) return 'VERY_GOOD'
    if (score >= 60) return 'GOOD'
    if (score >= 40) return 'FAIR'
    return 'POOR'
  }

  /**
   * Batch update trust scores (run daily)
   */
  static async updateAllTrustScores(): Promise<void> {
    try {
      const users = await prisma.user.findMany({
        select: { id: true },
      })

      let updated = 0
      for (const user of users) {
        try {
          await this.updateTrustScore(user.id)
          updated++
        } catch (error) {
          logger.warn('Failed to update trust score for user', { userId: user.id })
        }
      }

      logger.info('Batch trust score update completed', { updated, total: users.length })
    } catch (error) {
      logger.error('Batch trust score update failed', error)
      throw error
    }
  }
}

export default TrustScoreService

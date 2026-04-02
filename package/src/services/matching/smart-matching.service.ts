import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * AI-BASED SMART MATCHING SERVICE
 * Production-grade worker matching with multiple factors
 * Uses weighted scoring algorithm for ranking
 */

interface MatchingFactor {
  distance: number // 0-100 (closer = higher)
  rating: number // 0-100 (higher rating = higher)
  completion: number // 0-100 (higher completion rate = higher)
  responseTime: number // 0-100 (faster response = higher)
  skillRelevance: number // 0-100 (exact category match = 100)
}

interface MatchingWeights {
  distance: number
  rating: number
  completion: number
  responseTime: number
  skillRelevance: number
}

interface WorkerMatch {
  workerId: string
  totalScore: number
  factors: MatchingFactor
}

export class SmartMatchingService {
  // Default weights (configurable per city via PlatformConfig)
  private static readonly DEFAULT_WEIGHTS: MatchingWeights = {
    distance: 0.2, // 20% - Geography
    rating: 0.25, // 25% - Quality
    completion: 0.2, // 20% - Reliability
    responseTime: 0.15, // 15% - Responsiveness
    skillRelevance: 0.2, // 20% - Exact match
  }

  /**
   * Find smart-matched workers for a job
   * Returns ranked list with scoring factors exposed
   */
  static async findSmartMatches(jobId: string, limit: number = 10): Promise<WorkerMatch[]> {
    try {
      // Get job details
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        include: {
          location: true,
          serviceCategory: true,
        },
      })

      if (!job) {
        throw new Error('Job not found')
      }

      // Get eligible workers
      const workers = await prisma.workerProfile.findMany({
        where: {
          // Workers who provide this service
          serviceCategories: {
            some: {
              id: job.serviceCategoryId,
            },
          },
          // Active workers only
          user: {
            isActive: true,
            role: 'WORKER',
          },
        },
        include: {
          user: true,
          serviceCategories: true,
          workerStatus: true,
        },
      })

      // Get platform config for this city (for weights)
      const platformConfig = await prisma.platformConfig.findFirst({
        where: {
          city: job.city,
        },
      })

      const weights = platformConfig
        ? JSON.parse(platformConfig.notes || '{}')?.weights || this.DEFAULT_WEIGHTS
        : this.DEFAULT_WEIGHTS

      // Score each worker
      const matches: WorkerMatch[] = []

      for (const worker of workers) {
        const factors = await this.calculateFactors(
          worker.userId,
          job.location,
          job.serviceCategory!.id
        )

        // Calculate weighted total
        const totalScore =
          factors.distance * weights.distance +
          factors.rating * weights.rating +
          factors.completion * weights.completion +
          factors.responseTime * weights.responseTime +
          factors.skillRelevance * weights.skillRelevance

        matches.push({
          workerId: worker.userId,
          totalScore,
          factors,
        })

        // Store in database for analytics
        await prisma.workerMatchingScore.upsert({
          where: {
            workerId_jobId: {
              workerId: worker.userId,
              jobId,
            },
          },
          create: {
            jobId,
            workerId: worker.userId,
            distanceScore: factors.distance,
            ratingScore: factors.rating,
            completionScore: factors.completion,
            responseTimeScore: factors.responseTime,
            skillRelevanceScore: factors.skillRelevance,
            totalScore,
            weights: JSON.stringify(weights),
          },
          update: {
            distanceScore: factors.distance,
            ratingScore: factors.rating,
            completionScore: factors.completion,
            responseTimeScore: factors.responseTime,
            skillRelevanceScore: factors.skillRelevance,
            totalScore,
          },
        })
      }

      // Sort by total score descending
      matches.sort((a, b) => b.totalScore - a.totalScore)

      logger.info('Smart matching completed', {
        jobId,
        matchCount: matches.length,
        topScore: matches[0]?.totalScore,
      })

      return matches.slice(0, limit)
    } catch (error) {
      logger.error('Smart matching failed', error)
      throw error
    }
  }

  /**
   * Calculate individual scoring factors for a worker
   */
  private static async calculateFactors(
    workerId: string,
    jobLocation: any,
    serviceCategoryId: string
  ): Promise<MatchingFactor> {
    // Get worker location
    const workerProfile = await prisma.workerProfile.findUnique({
      where: { userId: workerId },
      select: {
        latitude: true,
        longitude: true,
      },
    })

    // 1. Distance Score (0-100, closer = higher)
    let distanceScore = 0
    if (workerProfile && jobLocation) {
      const distance = this.calculateDistance(
        jobLocation.lat,
        jobLocation.lng,
        workerProfile.latitude || 0,
        workerProfile.longitude || 0
      )
      // 5km = 100, 50km = 10, >50km = 0
      distanceScore = Math.max(0, 100 - distance * 2)
    }

    // 2. Rating Score (0-100)
    const rating = await prisma.rating.findFirst({
      where: { workerId },
      select: { averageRating: true },
    })
    let ratingScore = (rating?.averageRating || 0) * 20 // 5 stars = 100

    // 3. Completion Rate Score (0-100)
    const analytics = await prisma.workerAnalytics.findUnique({
      where: { workerId },
      select: {
        totalJobsCompleted: true,
        totalJobsCancelled: true,
        totalJobsRejected: true,
      },
    })

    let completionScore = 0
    if (analytics) {
      const total =
        analytics.totalJobsCompleted +
        analytics.totalJobsCancelled +
        analytics.totalJobsRejected
      completionScore = total > 0 ? (analytics.totalJobsCompleted / total) * 100 : 50
    }

    // 4. Response Time Score (0-100, faster = higher)
    // Get average response time in minutes
    const responseData = await prisma.job.aggregate({
      where: {
        workerId,
        status: { not: 'PENDING' },
      },
      _avg: {
        acceptedAt: true, // Time from posting to acceptance
      },
    })

    let responseTimeScore = 100
    if (responseData._avg.acceptedAt) {
      const avgResponseMinutes =
        (responseData._avg.acceptedAt.getTime() - Date.now()) / (1000 * 60)
      // <5 mins = 100, 30 mins = 50, >60 mins = 0
      responseTimeScore = Math.max(0, 100 - avgResponseMinutes * 1.67)
    }

    // 5. Skill Relevance Score (0-100, exact match = 100)
    const hasSkill = await prisma.workerProfile.findFirst({
      where: {
        userId: workerId,
        serviceCategories: {
          some: {
            id: serviceCategoryId,
          },
        },
      },
    })

    const skillRelevanceScore = hasSkill ? 100 : 50 // 100 if skill matches, 50 if general

    return {
      distance: distanceScore,
      rating: ratingScore,
      completion: completionScore,
      responseTime: responseTimeScore,
      skillRelevance: skillRelevanceScore,
    }
  }

  /**
   * Helper: Haversine distance calculation
   */
  private static calculateDistance(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
  ): number {
    const R = 6371 // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180
    const dLng = ((lng2 - lng1) * Math.PI) / 180

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2)

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }

  /**
   * Update matching weights for a city
   * Called by admin to optimize matching
   */
  static async updateCityWeights(
    city: string,
    weights: Partial<MatchingWeights>
  ) {
    try {
      const config = await prisma.platformConfig.findFirst({
        where: { city },
      })

      if (!config) {
        throw new Error('City configuration not found')
      }

      const notes = JSON.parse(config.notes || '{}')
      notes.weights = { ...this.DEFAULT_WEIGHTS, ...weights }

      await prisma.platformConfig.update({
        where: { id: config.id },
        data: {
          notes: JSON.stringify(notes),
        },
      })

      logger.info('City matching weights updated', {
        city,
        weights,
      })
    } catch (error) {
      logger.error('Failed to update weights', error)
      throw error
    }
  }

  /**
   * Get matching score for analytics
   */
  static async getMatchingScore(jobId: string, workerId: string) {
    try {
      const score = await prisma.workerMatchingScore.findUnique({
        where: {
          workerId_jobId: {
            jobId,
            workerId,
          },
        },
      })

      return score
    } catch (error) {
      logger.error('Failed to get matching score', error)
      throw error
    }
  }
}

export default SmartMatchingService

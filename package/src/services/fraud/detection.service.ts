import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * FRAUD DETECTION SERVICE
 * Production-grade fraud detection system
 * Multiple detection factors combined for high accuracy
 */

interface FraudCheckResult {
  isFraud: boolean
  riskScore: number // 0-100
  factors: string[]
  actions: string[]
}

export class FraudDetectionService {
  private static readonly RISK_THRESHOLDS = {
    LOW: 30,
    MEDIUM: 55,
    HIGH: 75,
    CRITICAL: 90,
  }

  /**
   * Comprehensive fraud check on user signup
   */
  static async checkSignupFraud(
    userId: string,
    data: {
      phone: string
      email: string
      aadhaar?: string
      pan?: string
      location: { lat: number; lng: number }
    }
  ): Promise<FraudCheckResult> {
    try {
      const factors: string[] = []
      let riskScore = 0

      // Check 1: Duplicate Aadhaar (CRITICAL - identity fraud)
      if (data.aadhaar) {
        const existingAadhaar = await prisma.user.findFirst({
          where: {
            aadhaarToken: data.aadhaar,
            id: { not: userId },
          },
        })

        if (existingAadhaar) {
          factors.push('DUPLICATE_AADHAAR')
          riskScore += 40
        }
      }

      // Check 2: Duplicate phone (account farming)
      const existingPhone = await prisma.user.findFirst({
        where: {
          phone: data.phone,
          id: { not: userId },
        },
      })

      if (existingPhone) {
        factors.push('DUPLICATE_PHONE')
        riskScore += 25
      }

      // Check 3: Duplicate PAN (tax fraud)
      if (data.pan) {
        const existingPan = await prisma.user.findFirst({
          where: {
            panToken: data.pan,
            id: { not: userId },
          },
        })

        if (existingPan) {
          factors.push('DUPLICATE_PAN')
          riskScore += 35
        }
      }

      // Check 4: Location velocity (impossible travel)
      const recentLogins = await prisma.auditLog.findMany({
        where: {
          userId,
          action: 'LOGIN',
          createdAt: {
            gte: new Date(Date.now() - 2 * 60 * 60 * 1000), // Last 2 hours
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 2,
      })

      if (recentLogins.length === 2) {
        const lastLocation = JSON.parse(recentLogins[1].details || '{}').location || {}
        const distance = this.calculateDistance(
          data.location.lat,
          data.location.lng,
          lastLocation.lat,
          lastLocation.lng
        )
        const timeDiff = (recentLogins[0].createdAt.getTime() - recentLogins[1].createdAt.getTime()) / (1000 * 60)

        // Distance > 500km in < 2 hours = impossible travel (theoretical speed > 250km/h)
        if (distance > 500 && timeDiff < 120) {
          factors.push('IMPOSSIBLE_TRAVEL_VELOCITY')
          riskScore += 45
        }
      }

      // Check 5: Email verification status
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { emailVerified: true },
      })

      if (!user?.emailVerified) {
        factors.push('UNVERIFIED_EMAIL')
        riskScore += 15
      }

      // Determine severity
      const severity =
        riskScore > this.RISK_THRESHOLDS.CRITICAL
          ? 'CRITICAL'
          : riskScore > this.RISK_THRESHOLDS.HIGH
          ? 'HIGH'
          : riskScore > this.RISK_THRESHOLDS.MEDIUM
          ? 'MEDIUM'
          : 'LOW'

      // Determine actions
      const actions: string[] = []
      if (severity === 'CRITICAL') {
        actions.push('BLOCK_ACCOUNT', 'REQUIRE_REVERIFICATION')
      } else if (severity === 'HIGH') {
        actions.push('SUSPEND_ACCOUNT')
      } else if (severity === 'MEDIUM') {
        actions.push('FLAG_ACCOUNT')
      }

      // Log fraud alert if needed
      if (riskScore > this.RISK_THRESHOLDS.LOW) {
        await prisma.fraudAlert.create({
          data: {
            userId,
            alertType: factors[0] as any,
            severity: severity as any,
            riskScore,
            factorsDetected: factors,
            action: actions[0] as any,
          },
        })

        logger.warn('Fraud alert created at signup', {
          userId,
          riskScore,
          severity,
          factors,
        })
      }

      return {
        isFraud: riskScore > this.RISK_THRESHOLDS.MEDIUM,
        riskScore,
        factors,
        actions,
      }
    } catch (error) {
      logger.error('Fraud check failed', error)
      throw error
    }
  }

  /**
   * Monitor cancellation patterns
   */
  static async checkCancellationFraud(workerId: string): Promise<FraudCheckResult> {
    try {
      const factors: string[] = []
      let riskScore = 0

      // Get worker analytics
      const analytics = await prisma.workerAnalytics.findUnique({
        where: { workerId },
        select: {
          totalJobsCompleted: true,
          totalJobsCancelled: true,
        },
      })

      if (!analytics) {
        return {
          isFraud: false,
          riskScore: 0,
          factors: [],
          actions: [],
        }
      }

      const total = analytics.totalJobsCompleted + analytics.totalJobsCancelled
      const cancellationRate = (analytics.totalJobsCancelled / total) * 100

      // High cancellation rate = suspicious (>30%)
      if (cancellationRate > 30) {
        factors.push('EXCESSIVE_CANCELLATIONS')
        riskScore += Math.min(40, cancellationRate / 2) // Up to 40 points

        // Critical if > 50%
        if (cancellationRate > 50) {
          riskScore += 30
        }
      }

      // Recent cancellations (>5 in last 7 days)
      const recentCancellations = await prisma.job.count({
        where: {
          workerId,
          status: 'CANCELLED',
          updatedAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          },
        },
      })

      if (recentCancellations > 5) {
        factors.push('SUDDEN_CANCELLATION_SPIKE')
        riskScore += Math.min(30, recentCancellations * 5)
      }

      // Determine severity
      const severity =
        riskScore > this.RISK_THRESHOLDS.CRITICAL
          ? 'CRITICAL'
          : riskScore > this.RISK_THRESHOLDS.HIGH
          ? 'HIGH'
          : riskScore > this.RISK_THRESHOLDS.MEDIUM
          ? 'MEDIUM'
          : 'LOW'

      const actions: string[] = []
      if (severity === 'CRITICAL') {
        actions.push('BLOCK_ACCOUNT')
      } else if (severity === 'HIGH') {
        actions.push('SUSPEND_ACCOUNT')
      } else if (severity === 'MEDIUM') {
        actions.push('FLAG_ACCOUNT')
      }

      // Log alert if needed
      if (riskScore > this.RISK_THRESHOLDS.LOW) {
        await prisma.fraudAlert.create({
          data: {
            userId: workerId,
            alertType: 'EXCESSIVE_CANCELLATIONS',
            severity: severity as any,
            riskScore,
            factorsDetected: factors,
            action: actions[0] as any,
          },
        })
      }

      return {
        isFraud: riskScore > this.RISK_THRESHOLDS.MEDIUM,
        riskScore,
        factors,
        actions,
      }
    } catch (error) {
      logger.error('Cancellation fraud check failed', error)
      throw error
    }
  }

  /**
   * Check for payment fraud
   */
  static async checkPaymentFraud(customerId: string): Promise<FraudCheckResult> {
    try {
      const factors: string[] = []
      let riskScore = 0

      // Check for payment reversals (chargebacks)
      const reversals = await prisma.razorpayOrder.count({
        where: {
          customerId,
          status: 'REFUNDED',
          paidAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
        },
      })

      if (reversals > 2) {
        factors.push('EXCESSIVE_REFUNDS')
        riskScore += Math.min(35, reversals * 10)
      }

      // Check for failed payments (multiple retries)
      const failedPayments = await prisma.razorpayOrder.count({
        where: {
          customerId,
          status: 'FAILED',
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        },
      })

      if (failedPayments > 5) {
        factors.push('MULTIPLE_FAILED_PAYMENTS')
        riskScore += Math.min(25, failedPayments * 3)
      }

      // Check trust score
      const trustScore = await prisma.trustScore.findUnique({
        where: { userId: customerId },
        select: { overallScore: true },
      })

      if (trustScore && trustScore.overallScore < 30) {
        factors.push('LOW_TRUST_SCORE')
        riskScore += 20
      }

      const severity =
        riskScore > this.RISK_THRESHOLDS.CRITICAL
          ? 'CRITICAL'
          : riskScore > this.RISK_THRESHOLDS.HIGH
          ? 'HIGH'
          : 'LOW'

      const actions: string[] = []
      if (severity === 'CRITICAL') {
        actions.push('BLOCK_ACCOUNT', 'REFUND_INITIATED')
      } else if (severity === 'HIGH') {
        actions.push('REQUIRE_REVERIFICATION')
      }

      if (riskScore > this.RISK_THRESHOLDS.LOW) {
        await prisma.fraudAlert.create({
          data: {
            userId: customerId,
            alertType: 'PAYMENT_FRAUD',
            severity: severity as any,
            riskScore,
            factorsDetected: factors,
            action: actions[0] as any,
          },
        })
      }

      return {
        isFraud: riskScore > this.RISK_THRESHOLDS.MEDIUM,
        riskScore,
        factors,
        actions,
      }
    } catch (error) {
      logger.error('Payment fraud check failed', error)
      throw error
    }
  }

  /**
   * Helper: Calculate distance between two coordinates (Haversine formula)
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
   * Resolve fraud alert (admin action)
   */
  static async resolveFraudAlert(
    alertId: string,
    resolution: string,
    action?: string
  ) {
    try {
      const alert = await prisma.fraudAlert.update({
        where: { id: alertId },
        data: {
          isResolved: true,
          resolution,
          actionTakenAt: new Date(),
        },
      })

      logger.info('Fraud alert resolved', {
        alertId,
        resolution,
        action,
      })

      return alert
    } catch (error) {
      logger.error('Failed to resolve fraud alert', error)
      throw error
    }
  }
}

export default FraudDetectionService

import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * MULTI-REVENUE ENGINE SERVICE
 * 5 revenue streams for unicorn-scale monetization
 */

export class RevenueService {
  /**
   * 1. COMMISSION TRACKING
   * 10-25% commission per job
   */
  static async createCommission(
    jobId: string,
    amount: number,
    commissionPercent: number = 10,
    notes?: string
  ) {
    try {
      const commission = (amount * commissionPercent) / 100

      // Create revenue record
      const revenue = await prisma.revenue.create({
        data: {
          jobId,
          type: 'COMMISSION',
          amount,
          commission,
          commissionPercent,
          notes,
          status: 'EARNED',
        },
      })

      logger.business('commission_tracked', {
        jobId,
        amount,
        commission,
      })

      return revenue
    } catch (error) {
      logger.error('Commission tracking failed', error)
      throw error
    }
  }

  /**
   * 2. SUBSCRIPTION MANAGEMENT
   * Monthly recurring revenue
   */
  static async activateSubscription(
    userId: string,
    plan: 'BASIC' | 'PRO' | 'PREMIUM',
    billingCycle: 'MONTHLY' | 'YEARLY' = 'MONTHLY'
  ) {
    try {
      const pricing = {
        BASIC: { monthly: 99, yearly: 999 },
        PRO: { monthly: 299, yearly: 2999 },
        PREMIUM: { monthly: 999, yearly: 9999 },
      }

      const price =
        billingCycle === 'YEARLY'
          ? pricing[plan].yearly
          : pricing[plan].monthly

      const subscription = await prisma.subscription.upsert({
        where: { userId },
        create: {
          userId,
          plan,
          billingCycle,
          monthlyAmount: pricing[plan].monthly,
          status: 'ACTIVE',
          startDate: new Date(),
          nextBillingDate: new Date(
            Date.now() +
              (billingCycle === 'MONTHLY'
                ? 30
                : 365) *
                24 *
                60 *
                60 *
                1000
          ),
        },
        update: {
          plan,
          status: 'ACTIVE',
          nextBillingDate: new Date(
            Date.now() +
              (billingCycle === 'MONTHLY'
                ? 30
                : 365) *
                24 *
                60 *
                60 *
                1000
          ),
        },
      })

      // Record subscription fee as revenue
      await prisma.revenue.create({
        data: {
          userId,
          type: 'SUBSCRIPTION',
          amount: price,
          commission: 0,
          status: 'EARNED',
          notes: `${plan} subscription (${billingCycle})`,
        },
      })

      logger.business('subscription_activated', {
        userId,
        plan,
        amount: price,
      })

      return subscription
    } catch (error) {
      logger.error('Subscription activation failed', error)
      throw error
    }
  }

  /**
   * 3. SURGE PRICING
   * Dynamic pricing during peak hours
   */
  static async calculateSurgeMultiplier(
    city: string,
    category: string,
    hour: number
  ): Promise<number> {
    try {
      // Peak hours: 9-11am, 6-8pm
      const isPeakHour = (hour >= 9 && hour <= 11) || (hour >= 18 && hour <= 20)
      const isWeekend = new Date().getDay() === 0 || new Date().getDay() === 6

      let multiplier = 1.0

      if (isPeakHour) multiplier *= 1.3 // 30% surge
      if (isWeekend) multiplier *= 1.2 // 20% weekend premium
      if (hour >= 24 || hour <= 5) multiplier *= 1.5 // Late night premium

      // Get demand level from analytics
      const demand = await prisma.jobDemand.findFirst({
        where: { city, category },
        orderBy: { createdAt: 'desc' },
      })

      if (demand && demand.demandLevel === 'HIGH') {
        multiplier *= 1.5 // 50% additional surge
      } else if (demand && demand.demandLevel === 'CRITICAL') {
        multiplier *= 2.0 // 100% additional surge
      }

      return Math.min(multiplier, 3.0) // Cap at 3x
    } catch (error) {
      logger.error('Surge calculation failed', error)
      return 1.0 // Default: no surge
    }
  }

  /**
   * 4. LEAD FEES
   * Workers pay to get exclusive access to jobs
   */
  static async purchaseLeadAccess(
    workerId: string,
    leadsCount: number,
    pricePerLead: number = 50
  ) {
    try {
      const totalPrice = leadsCount * pricePerLead

      // Record transaction
      const transaction = await prisma.leadTransaction.create({
        data: {
          workerId,
          leadsCount,
          totalPrice,
          pricePerLead,
          status: 'COMPLETED',
        },
      })

      // Record as revenue
      await prisma.revenue.create({
        data: {
          userId: workerId,
          type: 'LEAD_FEE',
          amount: totalPrice,
          commission: 0,
          status: 'EARNED',
          notes: `Lead access: ${leadsCount} leads`,
        },
      })

      // Add leads to worker
      const worker = await prisma.workerProfile.update({
        where: { userId: workerId },
        data: {
          availableLeads: { increment: leadsCount },
        },
      })

      logger.business('lead_purchase', {
        workerId,
        leadsCount,
        totalPrice,
      })

      return transaction
    } catch (error) {
      logger.error('Lead purchase failed', error)
      throw error
    }
  }

  /**
   * 5. ADVERTISEMENTS
   * Featured listings, sponsored search, brand partnerships
   */
  static async createAd(
    workerId: string,
    adType: 'FEATURED' | 'SPONSORED' | 'BANNER',
    durationDays: number,
    monthlyPrice: number = 299
  ) {
    try {
      const totalPrice = (monthlyPrice / 30) * durationDays
      const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)

      const ad = await prisma.workerAd.create({
        data: {
          workerId,
          adType,
          durationDays,
          monthlyPrice,
          totalPrice,
          status: 'ACTIVE',
          startsAt: new Date(),
          expiresAt,
        },
      })

      // Record revenue
      await prisma.revenue.create({
        data: {
          userId: workerId,
          type: 'ADVERTISEMENT',
          amount: totalPrice,
          commission: 0,
          status: 'EARNED',
          notes: `${adType} ad for ${durationDays} days`,
        },
      })

      logger.business('ad_created', {
        workerId,
        adType,
        totalPrice,
      })

      return ad
    } catch (error) {
      logger.error('Ad creation failed', error)
      throw error
    }
  }

  /**
   * Get all revenue streams for a period
   */
  static async getRevenueReport(
    startDate: Date,
    endDate: Date
  ): Promise<{
    commission: number
    subscriptions: number
    leadFees: number
    ads: number
    total: number
  }> {
    try {
      const period = {
        gte: startDate,
        lte: endDate,
      }

      const commission = await prisma.revenue.aggregate({
        where: { type: 'COMMISSION', createdAt: period },
        _sum: { commission: true },
      })

      const subscriptions = await prisma.revenue.aggregate({
        where: { type: 'SUBSCRIPTION', createdAt: period },
        _sum: { amount: true },
      })

      const leadFees = await prisma.revenue.aggregate({
        where: { type: 'LEAD_FEE', createdAt: period },
        _sum: { amount: true },
      })

      const ads = await prisma.revenue.aggregate({
        where: { type: 'ADVERTISEMENT', createdAt: period },
        _sum: { amount: true },
      })

      const total =
        (commission._sum.commission || 0) +
        (subscriptions._sum.amount || 0) +
        (leadFees._sum.amount || 0) +
        (ads._sum.amount || 0)

      return {
        commission: commission._sum.commission || 0,
        subscriptions: subscriptions._sum.amount || 0,
        leadFees: leadFees._sum.amount || 0,
        ads: ads._sum.amount || 0,
        total,
      }
    } catch (error) {
      logger.error('Revenue report generation failed', error)
      throw error
    }
  }

  /**
   * Payout to workers (from commissions)
   */
  static async processMonthlyPayout(workerId: string) {
    try {
      // Get worker earnings
      const earnings = await prisma.revenue.aggregate({
        where: {
          userId: workerId,
          type: 'COMMISSION',
          status: 'EARNED',
          createdAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
        },
        _sum: { commission: true },
      })

      const amount = earnings._sum.commission || 0

      if (amount <= 0) {
        logger.warn('No earnings to payout', { workerId })
        return null
      }

      // Create payout
      const payout = await prisma.workerPayout.create({
        data: {
          workerId,
          amount,
          status: 'PROCESSED',
          paidAt: new Date(),
        },
      })

      // Mark earnings as paid out
      await prisma.revenue.updateMany({
        where: {
          userId: workerId,
          type: 'COMMISSION',
          status: 'EARNED',
        },
        data: { status: 'PAID_OUT' },
      })

      logger.business('worker_payout_processed', {
        workerId,
        amount,
      })

      return payout
    } catch (error) {
      logger.error('Payout processing failed', error)
      throw error
    }
  }
}

export default RevenueService

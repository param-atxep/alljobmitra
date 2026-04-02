import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'
import { authenticateRequest } from '@/lib/auth'
import { RevenueService } from '@/services/revenue/revenue.service'

/**
 * SUBSCRIPTIONS API
 * Manage user subscription plans (BASIC, PRO, PREMIUM)
 */

// POST /api/subscriptions - Subscribe to plan
export async function subscribe(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { plan, billingCycle } = await req.json()

    if (!plan || !billingCycle) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Get pricing for plan
    const pricing = getPlanPricing(plan, billingCycle)

    // Check existing subscription
    const existing = await prisma.subscription.findUnique({
      where: { userId: user.id },
    })

    if (existing && existing.status === 'ACTIVE') {
      return NextResponse.json(
        { error: 'You already have an active subscription' },
        { status: 400 }
      )
    }

    // Create subscription
    const nextBillingDate = new Date()
    if (billingCycle === 'MONTHLY') {
      nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)
    } else {
      nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1)
    }

    const subscription = await prisma.subscription.create({
      data: {
        userId: user.id,
        plan,
        billingCycle,
        monthlyAmount: pricing.monthlyAmount,
        totalAmount: pricing.totalAmount,
        startDate: new Date(),
        nextBillingDate,
        status: 'ACTIVE',
      },
    })

    // Record revenue
    await RevenueService.createCommission(
      '', // No job ID
      pricing.totalAmount,
      10,
      'SUBSCRIPTION'
    )

    logger.business('subscription_created', {
      userId: user.id,
      plan,
      billingCycle,
      amount: pricing.totalAmount,
    })

    return NextResponse.json({
      success: true,
      subscription,
      message: `Subscribed to ${plan} plan. ₹${pricing.monthlyAmount}/month. Next billing on ${nextBillingDate.toLocaleDateString()}`,
    })
  } catch (error) {
    logger.error('Subscription creation failed', error)
    return NextResponse.json({ error: 'Failed to create subscription' }, { status: 500 })
  }
}

// GET /api/subscriptions - Get user subscription
export async function getUserSubscription(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const subscription = await prisma.subscription.findUnique({
      where: { userId: user.id },
    })

    if (!subscription) {
      return NextResponse.json({
        subscription: null,
        message: 'No active subscription',
      })
    }

    return NextResponse.json({
      success: true,
      subscription,
      daysUntilRenewal: Math.ceil(
        (subscription.nextBillingDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      ),
    })
  } catch (error) {
    logger.error('Get subscription failed', error)
    return NextResponse.json({ error: 'Failed to fetch subscription' }, { status: 500 })
  }
}

// POST /api/subscriptions/cancel - Cancel subscription
export async function cancelSubscription(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { reason } = await req.json()

    const subscription = await prisma.subscription.update({
      where: { userId: user.id },
      data: {
        status: 'CANCELLED',
        cancellationDate: new Date(),
      },
    })

    logger.business('subscription_cancelled', {
      userId: user.id,
      plan: subscription.plan,
      reason,
    })

    return NextResponse.json({
      success: true,
      message: 'Subscription cancelled. You can resubscribe anytime.',
    })
  } catch (error) {
    logger.error('Subscription cancellation failed', error)
    return NextResponse.json(
      { error: 'Failed to cancel subscription' },
      { status: 500 }
    )
  }
}

// POST /api/subscriptions/upgrade - Upgrade plan
export async function upgradeSubscription(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { newPlan } = await req.json()

    const current = await prisma.subscription.findUnique({
      where: { userId: user.id },
    })

    if (!current || current.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'No active subscription to upgrade' },
        { status: 400 }
      )
    }

    // Calculate prorated amount (pro-rata for remaining days)
    const daysRemaining = Math.ceil(
      (current.nextBillingDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    )
    const dailyRateOld = current.monthlyAmount / 30
    const creditOld = dailyRateOld * daysRemaining

    const newPricing = getPlanPricing(newPlan, current.billingCycle)
    const dailyRateNew = newPricing.monthlyAmount / 30
    const chargeNew = dailyRateNew * daysRemaining

    // Net charge = new - credit from old
    const netCharge = Math.max(0, chargeNew - creditOld)

    // Update subscription
    const updated = await prisma.subscription.update({
      where: { userId: user.id },
      data: {
        plan: newPlan,
        monthlyAmount: newPricing.monthlyAmount,
        startDate: new Date(),
        nextBillingDate: new Date(
          Date.now() +
            (current.billingCycle === 'MONTHLY' ? 30 : 365) * 24 * 60 * 60 * 1000
        ),
      },
    })

    logger.business('subscription_upgraded', {
      userId: user.id,
      fromPlan: current.plan,
      toPlan: newPlan,
      netCharge,
    })

    return NextResponse.json({
      success: true,
      subscription: updated,
      message: `Upgraded to ${newPlan}. Additional charge: ₹${netCharge.toFixed(2)}`,
    })
  } catch (error) {
    logger.error('Subscription upgrade failed', error)
    return NextResponse.json({ error: 'Failed to upgrade subscription' }, { status: 500 })
  }
}

// GET /api/subscriptions/plans - Get all available plans
export async function getPlans(req: NextRequest) {
  const plans = {
    BASIC: {
      monthly: {
        monthlyAmount: 99,
        benefits: [
          '5% discount on all jobs',
          'Priority support',
          'Job history tracking',
          'Basic analytics',
        ],
      },
      yearly: {
        monthlyAmount: 79,
        yearlyAmount: 948,
        savings: 15,
        benefits: [
          '10% discount on all jobs',
          'Priority support',
          'Job history tracking',
          'Basic analytics',
          'Free month (save ₹99)',
        ],
      },
    },
    PRO: {
      monthly: {
        monthlyAmount: 299,
        benefits: [
          '15% discount on all jobs',
          '24/7 priority support',
          'Unlimited job history',
          'Advanced analytics',
          'Monthly bonus ₹500',
          'Exclusive flash deals',
        ],
      },
      yearly: {
        monthlyAmount: 239,
        yearlyAmount: 2868,
        savings: 20,
        benefits: [
          '20% discount on all jobs',
          '24/7 priority support',
          'Unlimited job history',
          'Advanced analytics',
          'Monthly bonus ₹750',
          'Exclusive flash deals',
          'Free 2 months (save ₹598)',
        ],
      },
    },
    PREMIUM: {
      monthly: {
        monthlyAmount: 999,
        benefits: [
          '25% discount on all jobs',
          'Dedicated account manager',
          'Unlimited everything',
          'Premium analytics dashboard',
          'Monthly bonus ₹2,000',
          'VIP access to exclusive services',
          '24/7 white-glove support',
          'Free surge pricing upgrades',
        ],
      },
      yearly: {
        monthlyAmount: 799,
        yearlyAmount: 9588,
        savings: 30,
        benefits: [
          '30% discount on all jobs',
          'Dedicated account manager',
          'Unlimited everything',
          'Premium analytics dashboard',
          'Monthly bonus ₹3,000',
          'VIP access to exclusive services',
          '24/7 white-glove support',
          'Free surge pricing upgrades',
          'Free 3 months (save ₹2,997)',
        ],
      },
    },
  }

  return NextResponse.json({
    success: true,
    plans,
    message: 'Available subscription plans',
  })
}

/**
 * Helper function to get plan pricing
 */
function getPlanPricing(
  plan: string,
  billingCycle: string
): { monthlyAmount: number; totalAmount: number } {
  const pricing: Record<string, Record<string, any>> = {
    BASIC: {
      MONTHLY: { monthlyAmount: 99, totalAmount: 99 },
      YEARLY: { monthlyAmount: 79, totalAmount: 948 },
    },
    PRO: {
      MONTHLY: { monthlyAmount: 299, totalAmount: 299 },
      YEARLY: { monthlyAmount: 239, totalAmount: 2868 },
    },
    PREMIUM: {
      MONTHLY: { monthlyAmount: 999, totalAmount: 999 },
      YEARLY: { monthlyAmount: 799, totalAmount: 9588 },
    },
  }

  return pricing[plan]?.[billingCycle] || { monthlyAmount: 0, totalAmount: 0 }
}

/**
 * Route handlers for API routes
 */
export const subscriptionRoutes = {
  'POST /api/subscriptions': subscribe,
  'GET /api/subscriptions': getUserSubscription,
  'POST /api/subscriptions/cancel': cancelSubscription,
  'POST /api/subscriptions/upgrade': upgradeSubscription,
  'GET /api/subscriptions/plans': getPlans,
}

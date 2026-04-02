import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'
import { RevenueService } from '@/services/revenue/revenue.service'

/**
 * PRICING API
 * Dynamic pricing, surge pricing, demand management
 */

// GET /api/pricing/surge - Get current surge multiplier
export async function getSurgeMultiplier(req: NextRequest) {
  try {
    const { city, category, hour } = Object.fromEntries(req.nextUrl.searchParams)

    if (!city || !category) {
      return NextResponse.json(
        { error: 'Missing city or category' },
        { status: 400 }
      )
    }

    const currentHour = hour ? parseInt(hour) : new Date().getHours()
    const currentDate = new Date()
    const dayOfWeek = currentDate.getDay()

    // Get demand level
    const demand = await prisma.jobDemand.findUnique({
      where: {
        city_category_hour_dayOfWeek: {
          city,
          category,
          hour: currentHour,
          dayOfWeek,
        },
      },
    })

    // Calculate surge multiplier
    const multiplier = demand?.surgeMultiplier ?? calculateSurgeMultiplier(
      currentHour,
      dayOfWeek,
      demand?.demandLevel || 'NORMAL'
    )

    return NextResponse.json({
      success: true,
      city,
      category,
      demandLevel: demand?.demandLevel || 'NORMAL',
      surgeMultiplier: multiplier,
      estimatedWaitTime: demand?.estimatedWaitTime || 5,
      message: `Current surge: ${multiplier}x (${
        multiplier > 1.2 ? 'Higher prices' : 'Standard pricing'
      })`,
    })
  } catch (error) {
    logger.error('Get surge multiplier failed', error)
    return NextResponse.json({ error: 'Failed to get surge multiplier' }, { status: 500 })
  }
}

// GET /api/pricing/estimate - Estimate job price based on surge/category
export async function estimatePrice(req: NextRequest) {
  try {
    const { city, category, basePrice } = Object.fromEntries(req.nextUrl.searchParams)

    if (!city || !category || !basePrice) {
      return NextResponse.json(
        { error: 'Missing required parameters (city, category, basePrice)' },
        { status: 400 }
      )
    }

    const base = parseFloat(basePrice as string)
    const currentHour = new Date().getHours()
    const dayOfWeek = new Date().getDay()

    // Get demand
    const demand = await prisma.jobDemand.findUnique({
      where: {
        city_category_hour_dayOfWeek: {
          city: city as string,
          category: category as string,
          hour: currentHour,
          dayOfWeek,
        },
      },
    })

    const demandLevel = demand?.demandLevel || 'NORMAL'
    const surgeMultiplier = demand?.surgeMultiplier ?? calculateSurgeMultiplier(
      currentHour,
      dayOfWeek,
      demandLevel
    )

    // Apply surge to base price
    const estimatedPrice = base * surgeMultiplier

    // Apply platform commission (10-25% based on surge)
    const commissionRate = surgeMultiplier > 1.5 ? 0.25 : 0.15
    const commission = estimatedPrice * commissionRate
    const workerEarning = estimatedPrice - commission

    return NextResponse.json({
      success: true,
      basePrice: base,
      surgeMultiplier,
      estimatedPrice: Math.round(estimatedPrice),
      commission: Math.round(commission),
      workerEarning: Math.round(workerEarning),
      demandLevel,
      breakdown: {
        base: Math.round(base),
        surgeIncrease: Math.round(estimatedPrice - base),
        platformCommission: Math.round(commission),
        workerGetsPaid: Math.round(workerEarning),
      },
    })
  } catch (error) {
    logger.error('Price estimation failed', error)
    return NextResponse.json({ error: 'Failed to estimate price' }, { status: 500 })
  }
}

// POST /api/pricing/demand-update - Update demand level (internal/admin)
export async function updateDemand(req: NextRequest) {
  try {
    const { city, category, demandLevel, activeJobs, availableWorkers, hour, dayOfWeek } =
      await req.json()

    if (!city || !category) {
      return NextResponse.json(
        { error: 'Missing city or category' },
        { status: 400 }
      )
    }

    const currentHour = hour ?? new Date().getHours()
    const currentDayOfWeek = dayOfWeek ?? new Date().getDay()

    // Calculate surge multiplier based on demand
    const surgeMultiplier = calculateSurgeMultiplier(
      currentHour,
      currentDayOfWeek,
      demandLevel || 'NORMAL'
    )

    // Estimate wait time based on demand
    const estimatedWaitTime = calculateWaitTime(activeJobs || 0, availableWorkers || 0)

    // Create or update demand record
    const demand = await prisma.jobDemand.upsert({
      where: {
        city_category_hour_dayOfWeek: {
          city,
          category,
          hour: currentHour,
          dayOfWeek: currentDayOfWeek,
        },
      },
      create: {
        city,
        category,
        demandLevel: demandLevel || 'NORMAL',
        surgeMultiplier,
        activeJobs: activeJobs || 0,
        availableWorkers: availableWorkers || 0,
        hour: currentHour,
        dayOfWeek: currentDayOfWeek,
        estimatedWaitTime,
      },
      update: {
        demandLevel: demandLevel || 'NORMAL',
        surgeMultiplier,
        activeJobs: activeJobs || 0,
        availableWorkers: availableWorkers || 0,
        estimatedWaitTime,
      },
    })

    logger.business('demand_updated', {
      city,
      category,
      demandLevel,
      surgeMultiplier,
    })

    return NextResponse.json({
      success: true,
      demand,
      message: `Demand updated for ${city}/${category}. Surge: ${surgeMultiplier}x`,
    })
  } catch (error) {
    logger.error('Demand update failed', error)
    return NextResponse.json({ error: 'Failed to update demand' }, { status: 500 })
  }
}

// GET /api/pricing/demand - Get demand levels by city/category
export async function getDemand(req: NextRequest) {
  try {
    const { city } = Object.fromEntries(req.nextUrl.searchParams)

    const demands = await prisma.jobDemand.findMany({
      where: city ? { city } : {},
      orderBy: [{ city: 'asc' }, { category: 'asc' }],
    })

    return NextResponse.json({
      success: true,
      demands,
      summary: {
        totalAreas: demands.length,
        criticalDemand: demands.filter((d) => d.demandLevel === 'CRITICAL').length,
        highDemand: demands.filter((d) => d.demandLevel === 'HIGH').length,
      },
    })
  } catch (error) {
    logger.error('Get demand failed', error)
    return NextResponse.json({ error: 'Failed to get demand levels' }, { status: 500 })
  }
}

// GET /api/pricing/report - Pricing report (admin)
export async function getPricingReport(req: NextRequest) {
  try {
    const { startDate, endDate, city } = Object.fromEntries(req.nextUrl.searchParams)

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const end = endDate ? new Date(endDate as string) : new Date()

    // Get pricing metrics
    const demands = await prisma.jobDemand.findMany({
      where: city ? { city } : {},
    })

    const avgSurge = demands.reduce((sum, d) => sum + d.surgeMultiplier, 0) / Math.max(demands.length, 1)
    const maxSurge = Math.max(...demands.map((d) => d.surgeMultiplier), 1.0)
    const criticalCount = demands.filter((d) => d.demandLevel === 'CRITICAL').length

    return NextResponse.json({
      success: true,
      report: {
        period: { start, end },
        totalAreas: demands.length,
        averageSurge: avgSurge.toFixed(2),
        maxSurge: maxSurge.toFixed(2),
        criticalDemandAreas: criticalCount,
        demandDistribution: {
          normal: demands.filter((d) => d.demandLevel === 'NORMAL').length,
          high: demands.filter((d) => d.demandLevel === 'HIGH').length,
          critical: criticalCount,
        },
      },
    })
  } catch (error) {
    logger.error('Get pricing report failed', error)
    return NextResponse.json({ error: 'Failed to get pricing report' }, { status: 500 })
  }
}

/**
 * Helper: Calculate surge multiplier based on time and demand
 */
function calculateSurgeMultiplier(hour: number, dayOfWeek: number, demandLevel: string): number {
  let multiplier = 1.0

  // Time-based surge
  if ((hour >= 9 && hour <= 11) || (hour >= 18 && hour <= 20)) {
    // Peak hours (9-11am, 6-8pm)
    multiplier *= 1.3
  } else if (hour >= 0 && hour < 5) {
    // Late night (12am-5am)
    multiplier *= 1.5
  }

  // Weekend surge
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    // Sunday or Saturday
    multiplier *= 1.2
  }

  // Demand-based surge
  if (demandLevel === 'HIGH') {
    multiplier *= 1.5
  } else if (demandLevel === 'CRITICAL') {
    multiplier *= 2.0
  }

  // Cap at 3x maximum
  return Math.min(multiplier, 3.0)
}

/**
 * Helper: Calculate estimated wait time
 */
function calculateWaitTime(activeJobs: number, availableWorkers: number): number {
  if (availableWorkers === 0) return 60 // 60 min wait if no workers
  if (activeJobs === 0) return 2 // 2 min base wait

  // Simple formula: (activeJobs / availableWorkers) * 10 + 2 min base
  return Math.min(Math.ceil((activeJobs / availableWorkers) * 10) + 2, 60)
}

/**
 * Route handlers for API routes
 */
export const pricingRoutes = {
  'GET /api/pricing/surge': getSurgeMultiplier,
  'GET /api/pricing/estimate': estimatePrice,
  'POST /api/pricing/demand-update': updateDemand,
  'GET /api/pricing/demand': getDemand,
  'GET /api/pricing/report': getPricingReport,
}

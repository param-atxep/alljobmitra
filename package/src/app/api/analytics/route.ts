import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'
import { authenticateRequest } from '@/lib/auth'

/**
 * ANALYTICS & METRICS API
 * Track DAU, MAU, retention, churn, revenue, unit economics
 */

// GET /api/analytics/user-metrics - User growth metrics
export async function getUserMetrics(req: NextRequest) {
  try {
    const { startDate, endDate } = Object.fromEntries(req.nextUrl.searchParams)

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = endDate ? new Date(endDate as string) : new Date()

    // Total users
    const totalUsers = await prisma.user.count()

    // New users in period
    const newUsers = await prisma.user.count({
      where: { createdAt: { gte: start, lte: end } },
    })

    // Active users (those with bookings in period)
    const activeUsers = await prisma.booking.groupBy({
      by: ['customerId'],
      where: { createdAt: { gte: start, lte: end } },
    })

    // By role
    const customers = await prisma.user.count({
      where: { role: 'CUSTOMER' },
    })

    const workers = await prisma.user.count({
      where: { role: 'WORKER' },
    })

    // Verified workers
    const verifiedWorkers = await prisma.workerProfile.count({
      where: { isApproved: true },
    })

    return NextResponse.json({
      success: true,
      metrics: {
        totalUsers,
        newUsersInPeriod: newUsers,
        activeUsersInPeriod: activeUsers.length,
        userGrowth: {
          customers,
          workers,
          verifiedWorkers,
          verificationRate: workers > 0 ? ((verifiedWorkers / workers) * 100).toFixed(1) : 0,
        },
      },
    })
  } catch (error) {
    logger.error('Get user metrics failed', error)
    return NextResponse.json({ error: 'Failed to get user metrics' }, { status: 500 })
  }
}

// GET /api/analytics/job-metrics - Job/booking metrics
export async function getJobMetrics(req: NextRequest) {
  try {
    const { startDate, endDate } = Object.fromEntries(req.nextUrl.searchParams)

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = endDate ? new Date(endDate as string) : new Date()

    // Total jobs
    const totalJobs = await prisma.job.count({
      where: { createdAt: { gte: start, lte: end } },
    })

    // Jobs by status
    const completedJobs = await prisma.job.count({
      where: { createdAt: { gte: start, lte: end }, status: 'COMPLETED' },
    })

    const cancelledJobs = await prisma.job.count({
      where: { createdAt: { gte: start, lte: end }, status: 'CANCELLED' },
    })

    const activeJobs = await prisma.job.count({
      where: { createdAt: { gte: start, lte: end }, status: { in: ['SEARCHING', 'ASSIGNED', 'IN_PROGRESS'] } },
    })

    // Average booking time (from creation to completion)
    const avgBookingTimes = await prisma.job.findMany({
      where: { createdAt: { gte: start, lte: end }, completedDate: { not: null } },
      select: { createdAt: true, completedDate: true },
    })

    const avgHours = avgBookingTimes.length > 0
      ? avgBookingTimes.reduce((sum, job) => {
          const hours = (job.completedDate!.getTime() - job.createdAt.getTime()) / (1000 * 60 * 60)
          return sum + hours
        }, 0) / avgBookingTimes.length
      : 0

    // Completion rate
    const completionRate = totalJobs > 0 ? ((completedJobs / totalJobs) * 100).toFixed(1) : 0

    return NextResponse.json({
      success: true,
      metrics: {
        totalJobs,
        completedJobs,
        cancelledJobs,
        activeJobs,
        completionRate: `${completionRate}%`,
        cancellationRate: totalJobs > 0 ? `${((cancelledJobs / totalJobs) * 100).toFixed(1)}%` : 0,
        averageJobDuration: `${avgHours.toFixed(1)} hours`,
        avgBookingTimeMinutes: (avgHours * 60).toFixed(0),
      },
    })
  } catch (error) {
    logger.error('Get job metrics failed', error)
    return NextResponse.json({ error: 'Failed to get job metrics' }, { status: 500 })
  }
}

// GET /api/analytics/revenue-metrics - Revenue metrics
export async function getRevenueMetrics(req: NextRequest) {
  try {
    const { startDate, endDate } = Object.fromEntries(req.nextUrl.searchParams)

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = endDate ? new Date(endDate as string) : new Date()

    // Revenue by type
    const revenues = await prisma.revenue.groupBy({
      by: ['type'],
      where: { createdAt: { gte: start, lte: end }, status: { in: ['EARNED', 'PAID_OUT'] } },
      _sum: { grossAmount: true },
    })

    const revenueBreakdown: Record<string, number> = {
      COMMISSION: 0,
      SUBSCRIPTION: 0,
      LEAD_FEE: 0,
      ADVERTISEMENT: 0,
      SURGE_PRICING: 0,
    }

    revenues.forEach((r) => {
      if (r.type && r._sum.grossAmount) {
        revenueBreakdown[r.type] = r._sum.grossAmount
      }
    })

    const totalRevenue = Object.values(revenueBreakdown).reduce((a, b) => a + b, 0)

    // Subscriptions
    const activeSubscriptions = await prisma.subscription.count({
      where: { status: 'ACTIVE' },
    })

    return NextResponse.json({
      success: true,
      metrics: {
        totalRevenue: Math.round(totalRevenue),
        revenueBreakdown: Object.entries(revenueBreakdown).map(([type, amount]) => ({
          type,
          amount: Math.round(amount),
          percentage: totalRevenue > 0 ? ((amount / totalRevenue) * 100).toFixed(1) : 0,
        })),
        subscriptions: {
          active: activeSubscriptions,
          mnr: Math.round(activeSubscriptions * 150), // Avg ₹150/month for conservative estimate
        },
      },
    })
  } catch (error) {
    logger.error('Get revenue metrics failed', error)
    return NextResponse.json({ error: 'Failed to get revenue metrics' }, { status: 500 })
  }
}

// GET /api/analytics/cohort - Cohort retention analysis
export async function getCohortAnalysis(req: NextRequest) {
  try {
    // Get users by signup date
    const users = await prisma.user.findMany({
      select: { id: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    })

    // Group by week of signup
    const cohorts: Record<string, { signups: number; returnedInWeek1: number; returnedInWeek4: number }> = {}

    for (const user of users) {
      const weekStart = new Date(user.createdAt)
      weekStart.setDate(weekStart.getDate() - weekStart.getDay())
      const weekKey = weekStart.toISOString().split('T')[0]

      if (!cohorts[weekKey]) {
        cohorts[weekKey] = { signups: 0, returnedInWeek1: 0, returnedInWeek4: 0 }
      }
      cohorts[weekKey].signups++

      // Check if user had bookings in week 1
      const week1End = new Date(user.createdAt)
      week1End.setDate(week1End.getDate() + 7)

      const booking1 = await prisma.booking.findFirst({
        where: {
          customerId: user.id,
          createdAt: { gte: user.createdAt, lte: week1End },
        },
      })

      if (booking1) cohorts[weekKey].returnedInWeek1++

      // Check if user had bookings in week 4
      const week4End = new Date(user.createdAt)
      week4End.setDate(week4End.getDate() + 28)

      const booking4 = await prisma.booking.findFirst({
        where: {
          customerId: user.id,
          createdAt: { gte: user.createdAt, lte: week4End },
        },
      })

      if (booking4) cohorts[weekKey].returnedInWeek4++
    }

    // Calculate retention percentages
    const cohortData = Object.entries(cohorts).map(([week, data]) => ({
      week,
      signups: data.signups,
      week1Retention: data.signups > 0 ? ((data.returnedInWeek1 / data.signups) * 100).toFixed(1) : 0,
      week4Retention: data.signups > 0 ? ((data.returnedInWeek4 / data.signups) * 100).toFixed(1) : 0,
    }))

    return NextResponse.json({
      success: true,
      cohortData,
      summary: {
        avgWeek1Retention: (
          cohortData.reduce((sum, c) => sum + parseFloat(c.week1Retention), 0) / Math.max(cohortData.length, 1)
        ).toFixed(1),
        avgWeek4Retention: (
          cohortData.reduce((sum, c) => sum + parseFloat(c.week4Retention), 0) / Math.max(cohortData.length, 1)
        ).toFixed(1),
      },
    })
  } catch (error) {
    logger.error('Get cohort analysis failed', error)
    return NextResponse.json({ error: 'Failed to get cohort analysis' }, { status: 500 })
  }
}

// GET /api/analytics/quality - Quality metrics (ratings, complaints)
export async function getQualityMetrics(req: NextRequest) {
  try {
    const { startDate, endDate } = Object.fromEntries(req.nextUrl.searchParams)

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = endDate ? new Date(endDate as string) : new Date()

    // Average ratings
    const reviews = await prisma.review.findMany({
      where: { createdAt: { gte: start, lte: end } },
      select: { rating: true },
    })

    const avgRating = reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(2)
      : 0

    // Rating distribution
    const ratingDistribution = [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: reviews.filter((r) => r.rating === rating).length,
    }))

    // Disputes/complaints
    const complaints = await prisma.dispute.count({
      where: { createdAt: { gte: start, lte: end }, status: { in: ['OPEN', 'INVESTIGATING'] } },
    })

    return NextResponse.json({
      success: true,
      metrics: {
        averageRating: `${avgRating}/5.0`,
        totalReviews: reviews.length,
        ratingDistribution,
        complaints,
        complaintRate: reviews.length > 0 ? ((complaints / reviews.length) * 100).toFixed(2) : 0,
        satisfactionScore: Math.max(0, 100 - (reviews.length > 0 ? (complaints / reviews.length) * 100 : 0)).toFixed(1),
      },
    })
  } catch (error) {
    logger.error('Get quality metrics failed', error)
    return NextResponse.json({ error: 'Failed to get quality metrics' }, { status: 500 })
  }
}

// GET /api/analytics/dashboard - Executive dashboard (all metrics)
export async function getDashboard(req: NextRequest) {
  try {
    // Get 30-day data
    const start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = new Date()

    // Users
    const totalUsers = await prisma.user.count()
    const newUsers = await prisma.user.count({
      where: { createdAt: { gte: start, lte: end } },
    })
    const customers = await prisma.user.count({ where: { role: 'CUSTOMER' } })
    const workers = await prisma.user.count({ where: { role: 'WORKER' } })

    // Jobs
    const totalJobs = await prisma.job.count({
      where: { createdAt: { gte: start, lte: end } },
    })
    const completedJobs = await prisma.job.count({
      where: { createdAt: { gte: start, lte: end }, status: 'COMPLETED' },
    })

    // Revenue
    const revenues = await prisma.revenue.aggregate({
      where: { createdAt: { gte: start, lte: end }, status: { in: ['EARNED', 'PAID_OUT'] } },
      _sum: { grossAmount: true },
    })
    const totalRevenue = revenues._sum.grossAmount || 0

    // Quality
    const reviews = await prisma.review.findMany({
      where: { createdAt: { gte: start, lte: end } },
      select: { rating: true },
    })
    const avgRating = reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(2)
      : 0

    return NextResponse.json({
      success: true,
      dashboard: {
        period: { start, end },
        kpis: {
          users: {
            total: totalUsers,
            new: newUsers,
            customers,
            workers,
          },
          jobs: {
            total: totalJobs,
            completed: completedJobs,
            completionRate: totalJobs > 0 ? ((completedJobs / totalJobs) * 100).toFixed(1) : 0,
          },
          revenue: {
            total: Math.round(totalRevenue),
            avgPerJob: totalJobs > 0 ? (totalRevenue / totalJobs).toFixed(0) : 0,
            cac: newUsers > 0 ? (5000 / newUsers).toFixed(0) : 0, // Rough CAC estimate
          },
          quality: {
            avgRating: `${avgRating}/5.0`,
            totalReviews: reviews.length,
          },
        },
      },
    })
  } catch (error) {
    logger.error('Get dashboard failed', error)
    return NextResponse.json({ error: 'Failed to get dashboard' }, { status: 500 })
  }
}

/**
 * Route handlers for API routes
 */
export const analyticsRoutes = {
  'GET /api/analytics/user-metrics': getUserMetrics,
  'GET /api/analytics/job-metrics': getJobMetrics,
  'GET /api/analytics/revenue-metrics': getRevenueMetrics,
  'GET /api/analytics/cohort': getCohortAnalysis,
  'GET /api/analytics/quality': getQualityMetrics,
  'GET /api/analytics/dashboard': getDashboard,
}

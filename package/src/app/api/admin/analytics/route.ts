import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

// GET /api/admin/analytics
// Get platform analytics
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    // Verify admin
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true },
    })

    if (user?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const days = parseInt(searchParams.get('days') || '7')

    // Get analytics data
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const analytics = await prisma.platformAnalytics.findMany({
      where: {
        date: { gte: startDate },
      },
      orderBy: { date: 'desc' },
    })

    // Aggregate stats
    const totalStats = {
      activeUsers: 0,
      totalRevenue: 0,
      totalJobs: 0,
      completedJobs: 0,
      fraudAlerts: 0,
      disputes: 0,
    }

    for (const day of analytics) {
      totalStats.activeUsers += day.activeCustomers + day.activeWorkers
      totalStats.totalRevenue += day.totalRevenue
      totalStats.totalJobs += day.totalJobs
      totalStats.completedJobs += day.completedJobs
      totalStats.fraudAlerts += day.fraudAlertsTriggered
    }

    logger.info('Analytics retrieved', { days, adminId: session.user.id })

    return NextResponse.json({
      success: true,
      data: {
        period: { days, startDate: startDate.toISOString() },
        aggregated: totalStats,
        daily: analytics,
      },
    })
  } catch (error) {
    logger.error('Analytics fetch error', error)
    return NextResponse.json(
      { error: 'Failed to fetch analytics' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/db'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'

// GET /api/payment/earnings
// Get worker earnings (worker only)
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Verify user is a worker
    const workerProfile = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!workerProfile) {
      return NextResponse.json(
        { error: 'Only workers can access earnings' },
        { status: 403 }
      )
    }

    // Get query parameters
    const searchParams = request.nextUrl.searchParams
    const startDateStr = searchParams.get('startDate')
    const endDateStr = searchParams.get('endDate')

    // Default to last 30 days if not specified
    const endDate = endDateStr ? new Date(endDateStr) : new Date()
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)

    const earnings = await RazorpayService.getWorkerEarnings(
      session.user.id,
      startDate,
      endDate
    )

    // Get additional stats from WorkerAnalytics
    const analytics = await prisma.workerAnalytics.findUnique({
      where: { workerId: session.user.id },
      select: {
        totalJobsCompleted: true,
        totalEarned: true,
        averageJobValue: true,
      },
    })

    logger.info('Worker earnings fetched', {
      workerId: session.user.id,
      startDate,
      endDate,
    })

    return NextResponse.json({
      success: true,
      data: {
        period: {
          startDate,
          endDate,
        },
        currentPeriod: earnings,
        allTime: {
          totalEarned: analytics?.totalEarned || 0,
          jobCount: analytics?.totalJobsCompleted || 0,
          averageValue: analytics?.averageJobValue || 0,
        },
      },
    })
  } catch (error) {
    logger.error('Worker earnings error', error)
    return NextResponse.json(
      { error: 'Failed to fetch earnings' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

// GET /api/admin/fraud-alerts
// List fraud alerts
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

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
    const severity = searchParams.get('severity') // CRITICAL, HIGH, MEDIUM, LOW
    const resolved = searchParams.get('resolved') === 'true' ? true : false
    const page = parseInt(searchParams.get('page') || '1')
    const limit = 20

    const skip = (page - 1) * limit

    // Build filter
    const filter: any = {}
    if (severity) filter.severity = severity
    if (!resolved) filter.isResolved = false // Default to unresolved

    const alerts = await prisma.fraudAlert.findMany({
      where: filter,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
      },
    })

    const total = await prisma.fraudAlert.count({ where: filter })

    logger.info('Fraud alerts retrieved', {
      adminId: session.user.id,
      severity,
      count: alerts.length,
    })

    return NextResponse.json({
      success: true,
      data: {
        alerts,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    })
  } catch (error) {
    logger.error('Fraud alerts fetch error', error)
    return NextResponse.json(
      { error: 'Failed to fetch alerts' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/fraud-alerts/[id]
// Resolve fraud alert
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()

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

    const { resolution, action } = await request.json()

    // Update alert
    const alert = await prisma.fraudAlert.update({
      where: { id: params.id },
      data: {
        isResolved: true,
        resolution,
        action: action as any,
        actionTakenAt: new Date(),
        actionTakenBy: session.user.id,
      },
    })

    // If action is to block user, update user status
    if (action === 'BLOCK_ACCOUNT') {
      await prisma.user.update({
        where: { id: alert.userId },
        data: { isActive: false },
      })

      logger.security('fraud_action_executed', 'high', {
        adminId: session.user.id,
        userId: alert.userId,
        action: 'ACCOUNT_BLOCKED',
        alertId: params.id,
      })
    }

    logger.info('Fraud alert resolved', {
      adminId: session.user.id,
      alertId: params.id,
      action,
    })

    return NextResponse.json({
      success: true,
      data: alert,
    })
  } catch (error) {
    logger.error('Fraud alert update error', error)
    return NextResponse.json(
      { error: 'Failed to resolve alert' },
      { status: 500 }
    )
  }
}

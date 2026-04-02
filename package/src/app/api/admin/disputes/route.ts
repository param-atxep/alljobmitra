import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/db'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'

// GET /api/admin/disputes
// List disputes for admin review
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
    const status = searchParams.get('status') // OPEN, INVESTIGATING, RESOLVED
    const page = parseInt(searchParams.get('page') || '1')
    const limit = 20

    const skip = (page - 1) * limit

    const filter: any = {}
    if (status) filter.status = status
    else filter.status = 'OPEN' // Default to open

    const disputes = await prisma.dispute.findMany({
      where: filter,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        complainant: {
          select: { id: true, name: true, email: true },
        },
        respondent: {
          select: { id: true, name: true, email: true },
        },
        job: {
          select: { id: true, title: true, amount: true },
        },
      },
    })

    const total = await prisma.dispute.count({ where: filter })

    logger.info('Disputes retrieved', {
      adminId: session.user.id,
      status,
      count: disputes.length,
    })

    return NextResponse.json({
      success: true,
      data: {
        disputes,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    })
  } catch (error) {
    logger.error('Disputes fetch error', error)
    return NextResponse.json(
      { error: 'Failed to fetch disputes' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/disputes/[id]
// Resolve dispute with refund if needed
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

    const {
      resolution,
      refund = false,
      refundAmount = 0,
    } = await request.json()

    // Get dispute details
    const dispute = await prisma.dispute.findUnique({
      where: { id: params.id },
      include: {
        job: {
          select: { id: true, amount: true },
        },
      },
    })

    if (!dispute) {
      return NextResponse.json(
        { error: 'Dispute not found' },
        { status: 404 }
      )
    }

    // Update dispute
    const updatedDispute = await prisma.dispute.update({
      where: { id: params.id },
      data: {
        status: 'RESOLVED',
        resolution,
        refundAmount: refund ? refundAmount || dispute.job.amount : 0,
        assignedTo: session.user.id,
        resolutionAt: new Date(),
      },
    })

    // Process refund if needed
    if (refund && refundAmount > 0) {
      const payment = await prisma.razorpayOrder.findFirst({
        where: { jobId: dispute.jobId },
        orderBy: { createdAt: 'desc' },
      })

      if (payment) {
        try {
          await RazorpayService.processRefund(
            payment.razorpayOrderId,
            refundAmount,
            `Dispute resolution: ${resolution}`
          )

          await prisma.auditLog.create({
            data: {
              userId: session.user.id,
              action: 'DISPUTE_REFUND_PROCESSED',
              details: JSON.stringify({
                disputeId: params.id,
                refundAmount,
                jobId: dispute.jobId,
              }),
            },
          })

          logger.business('dispute_refund_processed', {
            disputeId: params.id,
            refundAmount,
            jobId: dispute.jobId,
          })
        } catch (error) {
          logger.error('Refund processing failed during dispute resolution', error)
        }
      }
    }

    logger.info('Dispute resolved', {
      adminId: session.user.id,
      disputeId: params.id,
      refund,
    })

    return NextResponse.json({
      success: true,
      data: updatedDispute,
    })
  } catch (error) {
    logger.error('Dispute update error', error)
    return NextResponse.json(
      { error: 'Failed to resolve dispute' },
      { status: 500 }
    )
  }
}

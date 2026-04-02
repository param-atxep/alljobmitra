import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'
import { AppError } from '@/lib/errors'

// POST /api/payment/create-order
// Customer initiates payment for a completed job
export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { jobId, amount, description } = await request.json()

    // Get job details to verify ownership and get worker info
    const { prisma } = await import('@/lib/db')
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        workerProfile: {
          select: { userId: true },
        },
      },
    })

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      )
    }

    if (job.customerId !== session.user.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }

    if (job.status !== 'COMPLETED') {
      return NextResponse.json(
        { error: 'Job must be completed to initiate payment' },
        { status: 400 }
      )
    }

    // Create order
    const order = await RazorpayService.createOrder({
      jobId,
      customerId: session.user.id,
      workerId: job.workerProfile!.userId,
      amount,
      description: description || `Payment for job: ${jobId}`,
    })

    logger.info('Payment order created by customer', {
      customerId: session.user.id,
      jobId,
      amount,
    })

    return NextResponse.json(order, { status: 201 })
  } catch (error) {
    logger.error('Create order endpoint error', error)
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    )
  }
}

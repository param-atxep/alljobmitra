import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

const InitiatePaymentSchema = z.object({
  jobId: z.string().min(1),
  method: z.enum(['CASH', 'ONLINE', 'WALLET']),
  amount: z.number().positive(),
})

type InitiatePaymentInput = z.infer<typeof InitiatePaymentSchema>

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = InitiatePaymentSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid payment data')
    }

    const { jobId, method, amount } = validatedData.data

    // Get job
    const job = await prisma.job.findUnique({
      where: { id: jobId },
    })

    if (!job) {
      throw new ValidationError('Job not found')
    }

    if (job.customerId !== session.user.id) {
      throw new UnauthorizedError('You can only pay for your own jobs')
    }

    if (job.status !== 'COMPLETED') {
      throw new ValidationError('Can only pay for completed jobs')
    }

    // Check if payment already exists
    const existingPayment = await prisma.payment.findFirst({
      where: { jobId },
    })

    if (existingPayment && existingPayment.status === 'COMPLETED') {
      throw new ValidationError('Payment already completed for this job')
    }

    // Create payment record
    const payment = await prisma.payment.create({
      data: {
        jobId,
        customerId: job.customerId,
        workerId: job.workerId!,
        amount,
        method,
        status: method === 'CASH' ? 'PENDING' : 'PENDING',
      },
    })

    // For online payments, generate transaction ID (in real scenario, call Razorpay)
    if (method === 'ONLINE') {
      // TODO: Integrate Razorpay API
      // const razorpayResponse = await createRazorpayOrder({
      //   amount: amount * 100, // Convert to paise
      //   jobId,
      // })
      // payment.transactionId = razorpayResponse.id
      // await payment.save()
    }

    // Create notification
    await prisma.notification.create({
      data: {
        userId: job.workerId ? (await prisma.workerProfile.findUnique({
          where: { id: job.workerId },
          select: { userId: true },
        }))?.userId || '' : '',
        type: 'PAYMENT',
        title: 'New payment received',
        message: `Payment of ₹${amount} received for job "${job.title}"`,
        relatedId: jobId,
        relatedType: 'JOB',
      },
    })

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'PAYMENT_INITIATED',
        details: JSON.stringify({ jobId, method, amount }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: `Payment initiated via ${method}`,
        data: {
          paymentId: payment.id,
          amount: payment.amount,
          method: payment.method,
          status: payment.status,
          transactionId: payment.transactionId,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

// Confirm payment (for online payments after Razorpay callback)
export async function PUT(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const { paymentId, transactionId, status: newStatus } = body

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    })

    if (!payment) {
      throw new ValidationError('Payment not found')
    }

    if (payment.customerId !== session.user.id) {
      throw new UnauthorizedError('You can only update your own payments')
    }

    // Update payment status
    const updatedPayment = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: newStatus,
        transactionId: transactionId || payment.transactionId,
      },
    })

    // If payment completed, update job
    if (newStatus === 'COMPLETED') {
      // Create wallet transaction if applicable
      if (payment.method === 'WALLET') {
        // TODO: Update wallet balance
      }
    }

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'PAYMENT_CONFIRMED',
        details: JSON.stringify({ paymentId, status: newStatus }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: `Payment ${newStatus.toLowerCase()}`,
        data: updatedPayment,
      },
      { status: 200 }
    )
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

// Get payment details
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const jobId = searchParams.get('jobId')
    const paymentId = searchParams.get('paymentId')

    if (!jobId && !paymentId) {
      throw new ValidationError('jobId or paymentId parameter is required')
    }

    let payments

    if (paymentId) {
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
      })
      payments = payment ? [payment] : []
    } else {
      payments = await prisma.payment.findMany({
        where: { jobId },
      })
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Payment details fetched',
        data: payments,
      },
      { status: 200 }
    )
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

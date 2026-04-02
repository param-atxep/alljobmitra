import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'

// POST /api/payment/verify
// Verify payment signature and update order status
export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = await request.json()

    // Validate required fields
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Verify payment
    const result = await RazorpayService.verifyPayment({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    })

    logger.info('Payment verified', {
      customerId: session.user.id,
      razorpayOrderId,
    })

    return NextResponse.json({
      success: true,
      message: 'Payment verified successfully',
      data: {
        status: result.status,
        amount: result.totalAmount,
      },
    })
  } catch (error: any) {
    logger.error('Payment verification error', error)

    // Check if error is due to invalid signature
    if (error.message?.includes('Invalid payment signature')) {
      return NextResponse.json(
        { error: 'Invalid payment details' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Payment verification failed' },
      { status: 500 }
    )
  }
}

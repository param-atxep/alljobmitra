import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'

// GET /api/payment/status?orderId=xxx
// Get payment status for a specific order
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const orderId = searchParams.get('orderId')

    if (!orderId) {
      return NextResponse.json(
        { error: 'Order ID is required' },
        { status: 400 }
      )
    }

    const status = await RazorpayService.getPaymentStatus(orderId)

    logger.info('Payment status checked', {
      userId: session.user.id,
      orderId,
    })

    return NextResponse.json({
      success: true,
      data: status,
    })
  } catch (error: any) {
    logger.error('Payment status check error', error)

    if (error.message?.includes('Order not found')) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to get payment status' },
      { status: 500 }
    )
  }
}

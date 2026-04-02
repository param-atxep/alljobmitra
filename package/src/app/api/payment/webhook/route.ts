import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'

/**
 * Webhook handler for Razorpay events
 * CRITICAL: Verify webhook signature to prevent fraud
 * This endpoint is called by Razorpay infrastructure (not user-triggered)
 */

// Verify Razorpay webhook signature
function verifyWebhookSignature(
  body: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET!
  const hash = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')

  return hash === signature
}

export async function POST(request: NextRequest) {
  try {
    // Get raw body for signature verification
    const body = await request.text()

    // Get signature from header
    const signature = request.headers.get('x-razorpay-signature')

    if (!signature) {
      logger.warn('Webhook received without signature')
      return NextResponse.json(
        { error: 'Signature missing' },
        { status: 400 }
      )
    }

    // Verify signature
    if (!verifyWebhookSignature(body, signature)) {
      logger.warn('Webhook signature verification failed', {
        signature,
      })
      return NextResponse.json(
        { error: 'Signature verification failed' },
        { status: 403 }
      )
    }

    // Parse webhook payload
    const webhookData = JSON.parse(body)

    logger.info('Webhook received and verified', {
      event: webhookData.event,
      timestamp: webhookData.created_at,
    })

    // Process webhook
    await RazorpayService.handleWebhook(webhookData)

    return NextResponse.json(
      { success: true },
      { status: 200 }
    )
  } catch (error) {
    logger.error('Webhook processing error', error)

    // Always return 200 to Razorpay to prevent retries
    // Log errors for manual investigation
    return NextResponse.json(
      { success: true, message: 'Webhook received' },
      { status: 200 }
    )
  }
}

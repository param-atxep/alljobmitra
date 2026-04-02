import Razorpay from 'razorpay'
import crypto from 'crypto'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'
import { AppError } from '@/lib/errors'

/**
 * RAZORPAY PAYMENT SERVICE
 * Production-grade payment processing for India
 */

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
})

// Platform configuration
const PLATFORM_COMMISSION_PERCENT = 10 // 10% commission
const MIN_COMMISSION = 10 // Min ₹10

interface CreateOrderParams {
  jobId: string
  customerId: string
  workerId: string
  amount: number
  description: string
}

interface VerifyPaymentParams {
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}

export class RazorpayService {
  /**
   * Create Razorpay order
   * Called when customer initiates payment after job completion
   */
  static async createOrder(params: CreateOrderParams) {
    try {
      const {
        jobId,
        customerId,
        workerId,
        amount,
        description,
      } = params

      // Calculate commission
      const platformFee = Math.max(
        (amount * PLATFORM_COMMISSION_PERCENT) / 100,
        MIN_COMMISSION
      )
      const workerEarning = amount - platformFee

      // Validate amount (at least ₹1)
      if (amount < 1) {
        throw new AppError('Invalid amount', 400)
      }

      // Convert to paise (Razorpay requires amount in smallest unit)
      const amountInPaise = Math.round(amount * 100)

      // Create Razorpay order
      const order = await razorpay.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `job_${jobId}_${Date.now()}`,
        description,
        notes: {
          jobId,
          customerId,
          workerId,
          platformFee: platformFee.toFixed(2),
          workerEarning: workerEarning.toFixed(2),
        },
      })

      // Store in database
      const paymentRecord = await prisma.razorpayOrder.create({
        data: {
          jobId,
          customerId,
          workerId,
          razorpayOrderId: order.id,
          totalAmount: amount,
          platformFee,
          workerEarning,
          status: 'CREATED',
          receipt: order.receipt,
          notes: JSON.stringify(order.notes),
        },
      })

      logger.info('Razorpay order created', {
        razorpayOrderId: order.id,
        jobId,
        amount,
      })

      return {
        razorpayOrderId: order.id,
        amount,
        currency: order.currency,
        receipt: order.receipt,
      }
    } catch (error) {
      logger.error('Failed to create Razorpay order', error)
      throw new AppError('Payment order creation failed', 500)
    }
  }

  /**
   * Verify payment signature
   * Critical security check - prevents fraud
   */
  static async verifyPayment(params: VerifyPaymentParams) {
    try {
      const {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      } = params

      // Create signature
      const shasum = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      shasum.update(`${razorpayOrderId}|${razorpayPaymentId}`)
      const digest = shasum.digest('hex')

      // Verify signature matches
      if (digest !== razorpaySignature) {
        logger.warn('Invalid Razorpay signature', { razorpayOrderId })
        throw new AppError('Invalid payment signature', 400)
      }

      // Fetch payment details from Razorpay to verify
      const payment = await razorpay.payments.fetch(razorpayPaymentId)

      if (payment.status !== 'captured') {
        throw new AppError('Payment not captured', 400)
      }

      // Update database
      const updatedOrder = await prisma.razorpayOrder.update({
        where: { razorpayOrderId },
        data: {
          razorpayPaymentId,
          razorpaySignature,
          status: 'CAPTURED',
          paidAt: new Date(),
        },
      })

      // Update job status to completed
      await prisma.job.update({
        where: { id: updatedOrder.jobId },
        data: { status: 'COMPLETED' },
      })

      // Create audit log
      await prisma.auditLog.create({
        data: {
          userId: updatedOrder.customerId,
          action: 'PAYMENT_VERIFIED',
          details: JSON.stringify({
            razorpayOrderId,
            amount: updatedOrder.totalAmount,
          }),
        },
      })

      logger.info('Payment verified successfully', {
        razorpayOrderId,
        razorpayPaymentId,
      })

      return updatedOrder
    } catch (error) {
      logger.error('Payment verification failed', error)
      throw error
    }
  }

  /**
   * Webhook handler for payment events
   * Razorpay calls this endpoint to notify payment status
   */
  static async handleWebhook(webhookData: any) {
    try {
      const event = webhookData.event

      switch (event) {
        case 'payment.authorized':
          await this.handlePaymentAuthorized(webhookData.payload)
          break
        case 'payment.failed':
          await this.handlePaymentFailed(webhookData.payload)
          break
        case 'payment.captured':
          await this.handlePaymentCaptured(webhookData.payload)
          break
        case 'refund.created':
          await this.handleRefundCreated(webhookData.payload)
          break
        default:
          logger.info('Unhandled webhook event', { event })
      }

      return { success: true }
    } catch (error) {
      logger.error('Webhook processing failed', error)
      throw error
    }
  }

  private static async handlePaymentAuthorized(payload: any) {
    const { payment } = payload
    logger.info('Payment authorized', { paymentId: payment.id })

    // Update order status
    const order = await prisma.razorpayOrder.findUnique({
      where: { razorpayOrderId: payment.order_id },
    })

    if (order) {
      await prisma.razorpayOrder.update({
        where: { id: order.id },
        data: { status: 'AUTHORIZED' },
      })
    }
  }

  private static async handlePaymentCaptured(payload: any) {
    const { payment } = payload
    logger.info('Payment captured', { paymentId: payment.id })

    const order = await prisma.razorpayOrder.findUnique({
      where: { razorpayOrderId: payment.order_id },
    })

    if (order) {
      await prisma.razorpayOrder.update({
        where: { id: order.id },
        data: {
          razorpayPaymentId: payment.id,
          status: 'CAPTURED',
          paidAt: new Date(payment.created_at * 1000),
        },
      })

      // Create notification for worker
      await prisma.notificationQueue.create({
        data: {
          userId: order.workerId,
          type: 'PAYMENT',
          title: 'Payment Received',
          message: `Payment of ₹${order.totalAmount} for job received`,
          sendSMS: true,
          phone: (await prisma.user.findUnique({ where: { id: order.workerId }, select: { phone: true } }))?.phone,
          status: 'PENDING',
          relatedId: order.jobId,
        },
      })
    }
  }

  private static async handlePaymentFailed(payload: any) {
    const { payment } = payload
    logger.warn('Payment failed', { paymentId: payment.id })

    const order = await prisma.razorpayOrder.findUnique({
      where: { razorpayOrderId: payment.order_id },
    })

    if (order) {
      await prisma.razorpayOrder.update({
        where: { id: order.id },
        data: { status: 'FAILED' },
      })

      // Create notification for customer
      await prisma.notificationQueue.create({
        data: {
          userId: order.customerId,
          type: 'PAYMENT',
          title: 'Payment Failed',
          message: 'Your payment could not be processed. Please try again.',
          sendSMS: true,
          phone: (await prisma.user.findUnique({ where: { id: order.customerId }, select: { phone: true } }))?.phone,
          status: 'PENDING',
        },
      })
    }
  }

  private static async handleRefundCreated(payload: any) {
    const { refund } = payload
    logger.info('Refund created', { refundId: refund.id, paymentId: refund.payment_id })

    // Update order status and log refund
    const order = await prisma.razorpayOrder.findUnique({
      where: { razorpayPaymentId: refund.payment_id },
    })

    if (order) {
      await prisma.razorpayOrder.update({
        where: { id: order.id },
        data: { status: 'REFUNDED' },
      })
    }
  }

  /**
   * Process refund
   * Called when job is cancelled or dispute resolved
   */
  static async processRefund(
    razorpayOrderId: string,
    amount?: number,
    reason?: string
  ) {
    try {
      const order = await prisma.razorpayOrder.findUnique({
        where: { razorpayOrderId },
      })

      if (!order) {
        throw new AppError('Order not found', 404)
      }

      if (!order.razorpayPaymentId) {
        throw new AppError('Payment not found', 400)
      }

      // Create refund
      const refund = await razorpay.payments.refund(
        order.razorpayPaymentId,
        {
          amount: amount ? Math.round(amount * 100) : undefined, // Partial refund if amount specified
          notes: {
            reason: reason || 'Job cancellation',
            jobId: order.jobId,
          },
        }
      )

      logger.info('Refund processed', {
        refundId: refund.id,
        amount: refund.amount,
      })

      // Update order
      await prisma.razorpayOrder.update({
        where: { id: order.id },
        data: { status: 'REFUNDED' },
      })

      return refund
    } catch (error) {
      logger.error('Refund processing failed', error)
      throw new AppError('Refund failed', 500)
    }
  }

  /**
   * Get payment status
   */
  static async getPaymentStatus(razorpayOrderId: string) {
    try {
      const order = await prisma.razorpayOrder.findUnique({
        where: { razorpayOrderId },
      })

      if (!order) {
        throw new AppError('Order not found', 404)
      }

      return {
        status: order.status,
        amount: order.totalAmount,
        paidAt: order.paidAt,
        workerEarning: order.workerEarning,
      }
    } catch (error) {
      logger.error('Failed to get payment status', error)
      throw error
    }
  }

  /**
   * Get worker earnings
   */
  static async getWorkerEarnings(workerId: string, startDate: Date, endDate: Date) {
    try {
      const earnings = await prisma.razorpayOrder.aggregate({
        where: {
          workerId,
          status: 'CAPTURED',
          paidAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        _sum: {
          workerEarning: true,
        },
        _count: true,
      })

      return {
        totalEarned: earnings._sum.workerEarning || 0,
        jobCount: earnings._count,
      }
    } catch (error) {
      logger.error('Failed to get worker earnings', error)
      throw error
    }
  }

  /**
   * Get platform revenue
   */
  static async getPlatformRevenue(startDate: Date, endDate: Date) {
    try {
      const revenue = await prisma.razorpayOrder.aggregate({
        where: {
          status: 'CAPTURED',
          paidAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        _sum: {
          totalAmount: true,
          platformFee: true,
        },
        _count: true,
      })

      return {
        grossRevenue: revenue._sum.totalAmount || 0,
        platformFee: revenue._sum.platformFee || 0,
        transactionCount: revenue._count,
      }
    } catch (error) {
      logger.error('Failed to get platform revenue', error)
      throw error
    }
  }
}

export default RazorpayService

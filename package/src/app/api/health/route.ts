import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import CacheService from '@/lib/cache'
import RazorpayService from '@/services/payment/razorpay.service'
import { logger } from '@/lib/logger'

// GET /api/health
// System health check (public, no auth needed)
export async function GET(request: NextRequest) {
  try {
    const startTime = Date.now()
    const health: any = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {},
    }

    // Database health check
    try {
      const dbStart = Date.now()
      await prisma.$queryRaw`SELECT 1`
      const dbTime = Date.now() - dbStart
      health.services.database = {
        status: 'healthy',
        latency_ms: dbTime,
      }
    } catch (error) {
      health.services.database = {
        status: 'down',
        error: 'Database connection failed',
      }
      health.status = 'degraded'
    }

    // Redis health check
    try {
      const redisStart = Date.now()
      const redisHealthy = await CacheService.healthCheck()
      const redisTime = Date.now() - redisStart

      health.services.redis = {
        status: redisHealthy ? 'healthy' : 'down',
        latency_ms: redisTime,
      }
    } catch (error) {
      health.services.redis = {
        status: 'down',
        error: 'Redis connection failed',
      }
      health.status = 'degraded'
    }

    // Payment service check (mock - just check env vars)
    const paymentConfigured =
      !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET
    health.services.payment = {
      status: paymentConfigured ? 'healthy' : 'unavailable',
    }

    // API latency
    health.api_latency_ms = Date.now() - startTime

    // Store health status in database
    await prisma.systemHealth.upsert({
      where: { id: 'primary' },
      create: {
        id: 'primary',
        databaseStatus: health.services.database.status === 'healthy' ? 'HEALTHY' : 'DOWN',
        redisStatus: health.services.redis.status === 'healthy' ? 'HEALTHY' : 'DOWN',
        paymentServiceStatus: paymentConfigured ? 'HEALTHY' : 'UNKNOWN',
        databaseLatency: health.services.database.latency_ms || 0,
        redisLatency: health.services.redis.latency_ms || 0,
        apiLatency: health.api_latency_ms,
      },
      update: {
        databaseStatus: health.services.database.status === 'healthy' ? 'HEALTHY' : 'DOWN',
        redisStatus: health.services.redis.status === 'healthy' ? 'HEALTHY' : 'DOWN',
        databaseLatency: health.services.database.latency_ms || 0,
        redisLatency: health.services.redis.latency_ms || 0,
        apiLatency: health.api_latency_ms,
        lastCheckedAt: new Date(),
      },
    })

    const statusCode = health.status === 'healthy' ? 200 : 503

    return NextResponse.json(health, { status: statusCode })
  } catch (error) {
    logger.error('Health check error', error)
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: 'Health check failed',
      },
      { status: 503 }
    )
  }
}

import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible'
import { NextRequest, NextResponse } from 'next/server'
import { logger } from './logger'
import CacheService from './cache'

/**
 * RATE LIMITING SERVICE
 * Prevents API abuse, DDoS attacks, brute force
 * Uses both in-memory and Redis-based limiting
 */

/**
 * Rate limit rules per endpoint
 */
const RATE_LIMIT_RULES = {
  // Auth endpoints - strict
  'POST:/api/auth/signup': { points: 5, duration: 3600 }, // 5 per hour
  'POST:/api/auth/login': { points: 10, duration: 3600 }, // 10 per hour
  'POST:/api/auth/verify-otp': { points: 5, duration: 600 }, // 5 per 10 minutes
  'POST:/api/auth/send-otp': { points: 3, duration: 600 }, // 3 per 10 minutes

  // Payment endpoints - moderate
  'POST:/api/payment/create-order': { points: 100, duration: 3600 }, // 100 per hour
  'POST:/api/payment/verify': { points: 100, duration: 3600 },
  'POST:/api/payment/webhook': { points: 1000, duration: 3600 }, // Webhooks have more

  // Job endpoints - moderate
  'POST:/api/jobs': { points: 50, duration: 3600 }, // 50 posting per hour
  'GET:/api/jobs': { points: 1000, duration: 3600 }, // Many reads allowed
  'POST:/api/jobs/*/request': { points: 100, duration: 3600 }, // 100 requests per hour

  // Messages - moderate
  'POST:/api/messages': { points: 200, duration: 3600 }, // 200 messages per hour

  // General API - default
  'DEFAULT': { points: 1000, duration: 3600 }, // 1000 requests per hour
}

/**
 * In-memory rate limiter (fast, for single server)
 */
const memoryLimiters = new Map<string, RateLimiterMemory>()

function getMemoryLimiter(key: string): RateLimiterMemory {
  if (!memoryLimiters.has(key)) {
    const rule = getRule(key)
    memoryLimiters.set(
      key,
      new RateLimiterMemory({
        points: rule.points,
        duration: rule.duration,
      })
    )
  }
  return memoryLimiters.get(key)!
}

/**
 * Get rate limit rule for endpoint
 */
function getRule(
  key: string
): { points: number; duration: number } {
  for (const [pattern, rule] of Object.entries(RATE_LIMIT_RULES)) {
    if (pattern === 'DEFAULT') continue
    if (key.includes(pattern.split(':')[1])) {
      return rule
    }
  }
  return RATE_LIMIT_RULES.DEFAULT
}

/**
 * Check rate limit for user/IP
 */
export async function checkRateLimit(
  request: NextRequest,
  userId?: string
): Promise<{ allowed: boolean; remaining: number; retryAfter?: number }> {
  try {
    const methodPath = `${request.method}:${new URL(request.url).pathname}`
    const rule = getRule(methodPath)

    // Create unique key: user_id or IP:method:path
    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    const key = userId ? `user:${userId}:${methodPath}` : `ip:${ip}:${methodPath}`

    // Check Redis-based rate limit (for distributed systems)
    const redisCount = await CacheService.incrementRateLimit(
      `ratelimit:${key}`,
      rule.points,
      rule.duration
    )

    const remaining = Math.max(0, rule.points - redisCount)
    const isLimited = redisCount > rule.points

    if (isLimited) {
      logger.warn('Rate limit exceeded', {
        key,
        rule: methodPath,
        count: redisCount,
        limit: rule.points,
      })

      return {
        allowed: false,
        remaining: 0,
        retryAfter: rule.duration,
      }
    }

    return {
      allowed: true,
      remaining,
    }
  } catch (error) {
    logger.error('Rate limit check error', error)
    // On error, allow request (graceful degradation)
    return {
      allowed: true,
      remaining: 999,
    }
  }
}

/**
 * Rate limit middleware
 */
export async function rateLimitMiddleware(request: NextRequest) {
  // Get user ID from auth session if available
  const session = (request as any).session
  const userId = session?.user?.id

  const limit = await checkRateLimit(request, userId)

  if (!limit.allowed) {
    logger.security('rate_limit_exceeded', 'high', {
      userId,
      path: request.nextUrl.pathname,
      retryAfter: limit.retryAfter,
    })

    return NextResponse.json(
      {
        error: 'Too many requests',
        retryAfter: limit.retryAfter,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.retryAfter),
          'X-RateLimit-Remaining': '0',
        },
      }
    )
  }

  // Continue to next middleware/handler
  // Note: In production, use middleware.ts at root with this check
  return NextResponse.next({
    request: {
      headers: new Headers(request.headers),
    },
  })
}

/**
 * Decorator for route handlers to add rate limiting
 */
export function rateLimit(
  limit: number = 100,
  duration: number = 3600
) {
  return function <T extends Function>(target: T): T {
    return (async function (...args: any[]) {
      const request = args[0] as NextRequest
      const checkResult = await checkRateLimit(request)

      if (!checkResult.allowed) {
        return NextResponse.json(
          { error: 'Too many requests' },
          { status: 429 }
        )
      }

      return target.apply(this, args)
    }) as any
  }
}

/**
 * Get rate limit status for user
 */
export async function getRateLimitStatus(
  userId: string,
  endpoint: string
): Promise<{
  limit: number
  remaining: number
  resetAt: Date
}> {
  const rule = getRule(endpoint)
  const remaining = await CacheService.getRateLimitRemaining(
    `ratelimit:user:${userId}:${endpoint}`,
    rule.points
  )

  return {
    limit: rule.points,
    remaining,
    resetAt: new Date(Date.now() + rule.duration * 1000),
  }
}

/**
 * Block user from API
 */
export async function blockUser(userId: string) {
  const blockKey = `blocked:user:${userId}`
  await CacheService.set(blockKey, true, 24 * 60 * 60) // 24 hour block

  logger.security('user_blocked', 'high', { userId })
}

/**
 * Check if user is blocked
 */
export async function isUserBlocked(userId: string): Promise<boolean> {
  const blockKey = `blocked:user:${userId}`
  return (await CacheService.get<boolean>(blockKey)) === true
}

/**
 * Unblock user
 */
export async function unblockUser(userId: string) {
  const blockKey = `blocked:user:${userId}`
  await CacheService.delete(blockKey)

  logger.info('User unblocked', { userId })
}

export default {
  checkRateLimit,
  rateLimitMiddleware,
  rateLimit,
  getRateLimitStatus,
  blockUser,
  isUserBlocked,
  unblockUser,
}

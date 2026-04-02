import Redis from 'ioredis'
import { logger } from './logger'

/**
 * REDIS CACHING SERVICE
 * Production-grade caching for performance optimization
 * Reduces database load, improves API response times
 */

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000)
    return delay
  },
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
})

redis.on('error', (error) => {
  logger.error('Redis connection error', error)
})

redis.on('connect', () => {
  logger.info('Redis connected')
})

/**
 * Cache key prefixes (for namespacing)
 */
const CACHE_KEYS = {
  WORKERS: 'workers',
  JOBS: 'jobs',
  LOCATIONS: 'locations',
  CATEGORIES: 'categories',
  USER: 'user',
  RATINGS: 'ratings',
  SESSIONS: 'sessions',
  RATE_LIMIT: 'rate_limit',
}

/**
 * Cache TTL (Time To Live) in seconds
 */
const CACHE_TTL = {
  WORKER_LOCATIONS: 5 * 60, // 5 minutes (location updates frequently)
  WORKER_PROFILE: 10 * 60, // 10 minutes
  JOB_DETAILS: 2 * 60, // 2 minutes (job info changes)
  CATEGORIES: 24 * 60 * 60, // 24 hours (static)
  USER_PROFILE: 30 * 60, // 30 minutes
  RATINGS: 1 * 60 * 60, // 1 hour
  SESSIONS: 30 * 24 * 60 * 60, // 30 days
  RATE_LIMIT: 1 * 60 * 60, // 1 hour
}

export class CacheService {
  /**
   * Get cached value
   */
  static async get<T>(key: string): Promise<T | null> {
    try {
      const value = await redis.get(key)
      if (value) {
        logger.debug(`Cache hit: ${key}`)
        return JSON.parse(value)
      }
      return null
    } catch (error) {
      logger.warn(`Cache get error: ${key}`, { error })
      return null
    }
  }

  /**
   * Set cached value
   */
  static async set<T>(
    key: string,
    value: T,
    ttl: number = CACHE_TTL.USER_PROFILE
  ): Promise<void> {
    try {
      await redis.setex(
        key,
        ttl,
        JSON.stringify(value)
      )
      logger.debug(`Cache set: ${key}`, { ttl })
    } catch (error) {
      logger.warn(`Cache set error: ${key}`, { error })
    }
  }

  /**
   * Delete cached value
   */
  static async delete(key: string): Promise<void> {
    try {
      await redis.del(key)
      logger.debug(`Cache deleted: ${key}`)
    } catch (error) {
      logger.warn(`Cache delete error: ${key}`, { error })
    }
  }

  /**
   * Delete multiple cache keys by pattern
   */
  static async deletePattern(pattern: string): Promise<void> {
    try {
      const keys = await redis.keys(pattern)
      if (keys.length > 0) {
        await redis.del(...keys)
        logger.debug(`Cache pattern deleted: ${pattern}`, { count: keys.length })
      }
    } catch (error) {
      logger.warn(`Cache delete pattern error: ${pattern}`, { error })
    }
  }

  /**
   * Cache worker location
   */
  static async cacheWorkerLocation(
    workerId: string,
    location: { lat: number; lng: number }
  ): Promise<void> {
    const key = `${CACHE_KEYS.LOCATIONS}:worker:${workerId}`
    await this.set(location, location, CACHE_TTL.WORKER_LOCATIONS)
  }

  /**
   * Get cached worker location
   */
  static async getWorkerLocation(workerId: string): Promise<{ lat: number; lng: number } | null> {
    const key = `${CACHE_KEYS.LOCATIONS}:worker:${workerId}`
    return this.get(key)
  }

  /**
   * Cache worker profile
   */
  static async cacheWorkerProfile(
    workerId: string,
    profile: any
  ): Promise<void> {
    const key = `${CACHE_KEYS.WORKERS}:${workerId}`
    await this.set(key, profile, CACHE_TTL.WORKER_PROFILE)
  }

  /**
   * Get cached worker profile
   */
  static async getWorkerProfile(workerId: string): Promise<any | null> {
    const key = `${CACHE_KEYS.WORKERS}:${workerId}`
    return this.get(key)
  }

  /**
   * Cache job details
   */
  static async cacheJobDetails(
    jobId: string,
    job: any
  ): Promise<void> {
    const key = `${CACHE_KEYS.JOBS}:${jobId}`
    await this.set(key, job, CACHE_TTL.JOB_DETAILS)
  }

  /**
   * Get cached job details
   */
  static async getJobDetails(jobId: string): Promise<any | null> {
    const key = `${CACHE_KEYS.JOBS}:${jobId}`
    return this.get(key)
  }

  /**
   * Cache service categories
   */
  static async cacheCategories(categories: any[]): Promise<void> {
    const key = `${CACHE_KEYS.CATEGORIES}:all`
    await this.set(key, categories, CACHE_TTL.CATEGORIES)
  }

  /**
   * Get cached categories
   */
  static async getCategories(): Promise<any[] | null> {
    const key = `${CACHE_KEYS.CATEGORIES}:all`
    return this.get(key)
  }

  /**
   * Cache user session
   */
  static async cacheSession(
    sessionId: string,
    session: any
  ): Promise<void> {
    const key = `${CACHE_KEYS.SESSIONS}:${sessionId}`
    await this.set(key, session, CACHE_TTL.SESSIONS)
  }

  /**
   * Get cached session
   */
  static async getSession(sessionId: string): Promise<any | null> {
    const key = `${CACHE_KEYS.SESSIONS}:${sessionId}`
    return this.get(key)
  }

  /**
   * Rate limit buckets
   */
  static async incrementRateLimit(
    key: string,
    limit: number = 100,
    window: number = CACHE_TTL.RATE_LIMIT
  ): Promise<number> {
    try {
      const count = await redis.incr(key)
      if (count === 1) {
        await redis.expire(key, window)
      }
      return count
    } catch (error) {
      logger.error('Rate limit increment error', error)
      return 1
    }
  }

  /**
   * Check if rate limited
   */
  static async isRateLimited(
    key: string,
    limit: number
  ): Promise<boolean> {
    try {
      const count = await redis.get(key)
      return count ? parseInt(count) > limit : false
    } catch (error) {
      logger.warn('Rate limit check error', error)
      return false
    }
  }

  /**
   * Get rate limit remaining
   */
  static async getRateLimitRemaining(
    key: string,
    limit: number
  ): Promise<number> {
    try {
      const count = await redis.get(key)
      const current = count ? parseInt(count) : 0
      return Math.max(0, limit - current)
    } catch (error) {
      logger.warn('Get rate limit error', error)
      return limit
    }
  }

  /**
   * Health check
   */
  static async healthCheck(): Promise<boolean> {
    try {
      await redis.ping()
      return true
    } catch (error) {
      logger.error('Redis health check failed', error)
      return false
    }
  }

  /**
   * Clear all cache
   */
  static async clearAll(): Promise<void> {
    try {
      await redis.flushdb()
      logger.info('All cache cleared')
    } catch (error) {
      logger.error('Cache clear error', error)
    }
  }
}

/**
 * Middleware to cache GET responses
 */
export function cacheMiddleware(ttl: number = CACHE_TTL.USER_PROFILE) {
  return async (request: Request, response: Response) => {
    const cacheKey = `${request.method}:${request.url}`
    
    // Check cache for GET requests
    if (request.method === 'GET') {
      const cached = await CacheService.get(cacheKey)
      if (cached) {
        return new Response(JSON.stringify(cached), {
          headers: {
            'Content-Type': 'application/json',
            'X-Cache': 'HIT',
          },
        })
      }
    }

    // Cache POST responses too (for data consistency)
    if (response.ok && request.method !== 'DELETE') {
      const data = await response.clone().json()
      await CacheService.set(cacheKey, data, ttl)
    }

    return response
  }
}

export default CacheService

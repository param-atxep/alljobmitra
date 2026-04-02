import pino from 'pino'

/**
 * PRODUCTION LOGGING SERVICE
 * JSON structured logging with pino
 * Searchable, centralized, production-grade
 */

const isDevelopment = process.env.NODE_ENV === 'development'

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          include: 'level,time',
          singleLine: false,
        },
      }
    : undefined,
  base: {
    environment: process.env.NODE_ENV,
    service: 'alljobmitra-api',
    version: process.env.APP_VERSION || '1.0.0',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
})

/**
 * Convenience logging methods
 */
export const log = {
  /**
   * Log info message with context
   */
  info: (message: string, context?: Record<string, any>) => {
    logger.info({ ...context }, message)
  },

  /**
   * Log warning with context
   */
  warn: (message: string, context?: Record<string, any>) => {
    logger.warn({ ...context }, message)
  },

  /**
   * Log error with full details
   */
  error: (message: string, error?: any, context?: Record<string, any>) => {
    logger.error(
      {
        err: error instanceof Error ? {
          message: error.message,
          stack: error.stack,
          name: error.name,
        } : error,
        ...context,
      },
      message
    )
  },

  /**
   * Log debug info (only in development)
   */
  debug: (message: string, context?: Record<string, any>) => {
    logger.debug({ ...context }, message)
  },

  /**
   * Log API request/response
   */
  api: (
    method: string,
    path: string,
    statusCode: number,
    duration: number,
    userId?: string
  ) => {
    logger.info(
      {
        type: 'api_request',
        method,
        path,
        status: statusCode,
        duration_ms: duration,
        user_id: userId,
      },
      `${method} ${path}`
    )
  },

  /**
   * Log database query
   */
  database: (
    operation: string,
    table: string,
    duration: number,
    error?: string
  ) => {
    logger.info(
      {
        type: 'database_query',
        operation,
        table,
        duration_ms: duration,
        error,
      },
      `${operation} on ${table}`
    )
  },

  /**
   * Log security event
   */
  security: (
    event: string,
    severity: 'low' | 'medium' | 'high' | 'critical',
    details?: Record<string, any>
  ) => {
    logger[severity === 'critical' || severity === 'high' ? 'error' : 'warn'](
      {
        type: 'security_event',
        event,
        severity,
        ...details,
      },
      `Security: ${event}`
    )
  },

  /**
   * Log business event (payments, jobs, etc.)
   */
  business: (
    event: string,
    data?: Record<string, any>
  ) => {
    logger.info(
      {
        type: 'business_event',
        event,
        ...data,
      },
      `Business: ${event}`
    )
  },
}

export default logger

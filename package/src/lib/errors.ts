import { NextResponse } from 'next/server'
import { logger } from './logger'

/**
 * PRODUCTION ERROR HANDLING
 * Centralized error management with proper HTTP status codes
 */

/**
 * Custom application error class
 */
export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code?: string,
    public details?: Record<string, any>
  ) {
    super(message)
    this.name = 'AppError'
  }
}

/**
 * Validation error
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 400, 'VALIDATION_ERROR', details)
    this.name = 'ValidationError'
  }
}

/**
 * Authentication error
 */
export class AuthError extends AppError {
  constructor(message: string = 'Authentication failed') {
    super(message, 401, 'AUTH_ERROR')
    this.name = 'AuthError'
  }
}

/**
 * Authorization error
 */
export class ForbiddenError extends AppError {
  constructor(message: string = 'Access denied') {
    super(message, 403, 'FORBIDDEN')
    this.name = 'ForbiddenError'
  }
}

/**
 * Not found error
 */
export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404, 'NOT_FOUND')
    this.name = 'NotFoundError'
  }
}

/**
 * Conflict error (duplicate, constraint violation, etc.)
 */
export class ConflictError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 409, 'CONFLICT', details)
    this.name = 'ConflictError'
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests') {
    super(message, 429, 'RATE_LIMITED')
    this.name = 'RateLimitError'
  }
}

/**
 * Service unavailable error
 */
export class ServiceUnavailableError extends AppError {
  constructor(message: string = 'Service temporarily unavailable') {
    super(message, 503, 'SERVICE_UNAVAILABLE')
    this.name = 'ServiceUnavailableError'
  }
}

/**
 * Global error response handler
 */
export function handleError(error: any, context?: string) {
  // Log error with context
  if (error instanceof AppError) {
    logger.warn(`${context || 'Error'}: ${error.message}`, {
      code: error.code,
      statusCode: error.statusCode,
      details: error.details,
    })
  } else if (error instanceof Error) {
    logger.error(`${context || 'Error'}: ${error.message}`, error, {
      stack: error.stack,
    })
  } else {
    logger.error(`${context || 'Unknown error'}`, new Error(String(error)))
  }

  // Return appropriate response
  const statusCode = error.statusCode || 500
  const message =
    error.message ||
    (statusCode === 500
      ? 'Internal server error'
      : 'An error occurred')

  return NextResponse.json(
    {
      success: false,
      error: {
        message,
        code: error.code || 'INTERNAL_SERVER_ERROR',
        ...(process.env.NODE_ENV === 'development' && {
          details: error.details,
          stack: error.stack,
        }),
      },
    },
    { status: statusCode }
  )
}

/**
 * Async error wrapper for route handlers
 * Usage: export const POST = asyncHandler(async (req) => { ... })
 */
export function asyncHandler(
  fn: (req: any, context?: any) => Promise<Response>
) {
  return async (req: any, context?: any) => {
    try {
      return await fn(req, context)
    } catch (error) {
      return handleError(error, 'Route handler error')
    }
  }
}

/**
 * Validate request body against schema
 */
export function validateRequest(
  data: any,
  schema: Record<string, {
    type: string
    required?: boolean
    min?: number
    max?: number
    pattern?: RegExp
  }>
) {
  const errors: Record<string, string> = {}

  for (const [key, rules] of Object.entries(schema)) {
    const value = data[key]

    // Required check
    if (rules.required && !value) {
      errors[key] = `${key} is required`
      continue
    }

    if (!value) continue

    // Type check
    if (rules.type === 'string' && typeof value !== 'string') {
      errors[key] = `${key} must be a string`
    } else if (rules.type === 'number' && typeof value !== 'number') {
      errors[key] = `${key} must be a number`
    } else if (rules.type === 'boolean' && typeof value !== 'boolean') {
      errors[key] = `${key} must be a boolean`
    } else if (rules.type === 'array' && !Array.isArray(value)) {
      errors[key] = `${key} must be an array`
    }

    // Min/Max checks
    if (rules.type === 'string') {
      if (rules.min && value.length < rules.min) {
        errors[key] = `${key} must be at least ${rules.min} characters`
      }
      if (rules.max && value.length > rules.max) {
        errors[key] = `${key} must be at most ${rules.max} characters`
      }
    } else if (rules.type === 'number') {
      if (rules.min !== undefined && value < rules.min) {
        errors[key] = `${key} must be at least ${rules.min}`
      }
      if (rules.max !== undefined && value > rules.max) {
        errors[key] = `${key} must be at most ${rules.max}`
      }
    }

    // Pattern check
    if (rules.pattern && !rules.pattern.test(value)) {
      errors[key] = `${key} format is invalid`
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Validation failed', errors)
  }
}

/**
 * Safe database call with error handling
 */
export async function safeQuery<T>(
  operation: () => Promise<T>,
  errorMessage: string = 'Database operation failed'
): Promise<T> {
  try {
    return await operation()
  } catch (error: any) {
    logger.error(errorMessage, error)

    if (error.code === 'P2002') {
      // Unique constraint violation
      throw new ConflictError('Resource already exists')
    }
    if (error.code === 'P2025') {
      // Record not found
      throw new NotFoundError()
    }
    if (error.code === 'P2003') {
      // Foreign key constraint
      throw new ValidationError('Invalid reference')
    }

    throw error
  }
}

export default {
  AppError,
  ValidationError,
  AuthError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServiceUnavailableError,
  handleError,
  asyncHandler,
  validateRequest,
  safeQuery,
}

import { ApiResponse } from './types'

// ============ Response Helpers ============

export function successResponse<T>(
  message: string,
  data?: T,
  statusCode: number = 200
): { response: ApiResponse<T>; status: number } {
  return {
    response: {
      success: true,
      message,
      data,
    },
    status: statusCode,
  }
}

export function errorResponse(
  message: string,
  statusCode: number = 400
): { response: ApiResponse<null>; status: number } {
  return {
    response: {
      success: false,
      message,
      error: message,
    },
    status: statusCode,
  }
}

// ============ Error Classes ============

export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400)
    this.name = 'ValidationError'
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404)
    this.name = 'NotFoundError'
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403)
    this.name = 'ForbiddenError'
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409)
    this.name = 'ConflictError'
  }
}

// ============ API Error Handler ============

export function handleApiError(error: unknown) {
  console.error('API Error:', error)

  if (error instanceof AppError) {
    return {
      success: false,
      message: error.message,
      error: error.message,
      status: error.statusCode,
    }
  }

  if (error instanceof Error) {
    return {
      success: false,
      message: error.message || 'Internal server error',
      error: error.message,
      status: 500,
    }
  }

  return {
    success: false,
    message: 'Internal server error',
    error: 'Unknown error occurred',
    status: 500,
  }
}

// ============ Validation Helpers ============

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export function validatePhoneNumber(phone: string): boolean {
  const phoneRegex = /^[6-9]\d{9}$/
  return phoneRegex.test(phone)
}

export function validateAadhaar(aadhaar: string): boolean {
  const aadhaarRegex = /^\d{12}$/
  return aadhaarRegex.test(aadhaar)
}

export function validatePAN(pan: string): boolean {
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
  return panRegex.test(pan)
}

export function validatePincode(pincode: string): boolean {
  const pincodeRegex = /^\d{6}$/
  return pincodeRegex.test(pincode)
}

// ============ String Helpers ============

export function generateBookingNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substr(2, 5).toUpperCase()
  return `BK${timestamp}${random}`
}

export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ============ Number Helpers ============

export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371 // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// ============ Date Helpers ============

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60000)
}

export function isExpired(expiryDate: Date): boolean {
  return new Date() > expiryDate
}

// ============ Pagination Helpers ============

export function calculatePagination(
  page: number = 1,
  limit: number = 10
): { skip: number; take: number } {
  const skip = (page - 1) * limit
  return { skip, take: limit }
}

export function getPaginationInfo(
  page: number,
  limit: number,
  total: number
): { page: number; limit: number; total: number; pages: number } {
  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  }
}

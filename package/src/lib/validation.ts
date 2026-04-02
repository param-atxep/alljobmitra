import { z } from 'zod'

// ============ Authentication Schemas ============

export const SignupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
})

export const LoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const RoleSelectionSchema = z.object({
  role: z.enum(['CUSTOMER', 'WORKER']),
})

export const OTPSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian phone number'),
})

export const OTPVerificationSchema = z.object({
  phone: z.string(),
  code: z.string().length(6, 'OTP must be 6 digits'),
})

// ============ Customer Profile Schemas ============

export const CustomerProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian phone number'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
})

// ============ Worker/KYC Profile Schemas ============

export const WorkerBasicInfoSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian phone number'),
})

export const WorkerIdentitySchema = z.object({
  aadhaarNumber: z.string()
    .regex(/^\d{12}$/, 'Aadhaar must be 12 digits')
    .optional()
    .or(z.literal('')),
  panNumber: z.string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Invalid PAN format')
    .optional()
    .or(z.literal('')),
  aadhaarImage: z.string().url('Invalid image URL').optional(),
  panImage: z.string().url('Invalid image URL').optional(),
  selfieImage: z.string().url('Invalid image URL').optional(),
})

export const WorkerAddressSchema = z.object({
  address: z.string().min(5, 'Address must be at least 5 characters'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
})

export const WorkerEmergencySchema = z.object({
  referencePhone: z.string()
    .regex(/^[6-9]\d{9}$/, 'Invalid Indian phone number')
    .optional(),
})

export const WorkerProfessionalSchema = z.object({
  skills: z.array(z.string()).min(1, 'Select at least one skill'),
  experience: z.string().optional(),
  hourlyRate: z.number().min(0, 'Hourly rate must be positive'),
})

export const WorkerProfileSchema = z.object({
  ...WorkerBasicInfoSchema.shape,
  ...WorkerIdentitySchema.shape,
  ...WorkerAddressSchema.shape,
  ...WorkerEmergencySchema.shape,
  ...WorkerProfessionalSchema.shape,
})

// ============ Service Category Schemas ============

export const ServiceCategorySchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  slug: z.string().min(2, 'Slug is required'),
  icon: z.string().optional(),
  description: z.string().optional(),
})

// ============ Booking Schemas ============

export const BookingSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().optional(),
  categoryId: z.string().min(1, 'Category is required'),
  location: z.string().min(5, 'Location must be at least 5 characters'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  scheduledDate: z.date().refine(date => date > new Date(), 'Date must be in the future'),
  budget: z.number().positive('Budget must be positive').optional(),
  notes: z.string().optional(),
})

// ============ Rating Schemas ============

export const RatingSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  rating: z.number().min(1, 'Rating must be at least 1').max(5, 'Rating must be at most 5'),
  comment: z.string().optional(),
})

// ============ Type inference ============

export type SignupInput = z.infer<typeof SignupSchema>
export type LoginInput = z.infer<typeof LoginSchema>
export type RoleSelection = z.infer<typeof RoleSelectionSchema>
export type OTPInput = z.infer<typeof OTPSchema>
export type OTPVerification = z.infer<typeof OTPVerificationSchema>
export type CustomerProfileInput = z.infer<typeof CustomerProfileSchema>
export type WorkerProfileInput = z.infer<typeof WorkerProfileSchema>
export type ServiceCategoryInput = z.infer<typeof ServiceCategorySchema>
export type BookingInput = z.infer<typeof BookingSchema>
export type RatingInput = z.infer<typeof RatingSchema>

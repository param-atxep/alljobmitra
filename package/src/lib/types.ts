// Type definitions for the application

export type Role = 'CUSTOMER' | 'WORKER' | 'ADMIN'
export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type NotificationType = 'BOOKING' | 'MESSAGE' | 'APPROVAL' | 'RATING' | 'SYSTEM'

export interface IUser {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  role: Role
  isActive: boolean
  image: string | null
  emailVerified: Date | null
  phoneVerified: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface ICustomerProfile {
  id: string
  userId: string
  address: string | null
  city: string | null
  state: string | null
  pincode: string | null
  latitude: number | null
  longitude: number | null
  isVerified: boolean
  createdAt: Date
  updatedAt: Date
}

export interface IWorkerProfile {
  id: string
  userId: string
  aadhaarNumber: string | null
  panNumber: string | null
  aadhaarImage: string | null
  panImage: string | null
  selfieImage: string | null
  address: string | null
  city: string | null
  state: string | null
  pincode: string | null
  latitude: number | null
  longitude: number | null
  referencePhone: string | null
  skills: string | null
  experience: string | null
  hourlyRate: number
  isApproved: boolean
  approvalNotes: string | null
  rejectionReason: string | null
  rating: number
  reviewCount: number
  jobsCompleted: number
  totalEarnings: number
  isBanned: boolean
  banReason: string | null
  createdAt: Date
  updatedAt: Date
}

export interface IServiceCategory {
  id: string
  name: string
  slug: string
  icon: string | null
  description: string | null
  isActive: boolean
  order: number
  createdAt: Date
  updatedAt: Date
}

export interface IBooking {
  id: string
  bookingNumber: string
  customerId: string
  workerId: string
  categoryId: string
  title: string
  description: string | null
  location: string
  latitude: number | null
  longitude: number | null
  scheduledDate: Date
  completedDate: Date | null
  status: BookingStatus
  budget: number | null
  finalAmount: number | null
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ApiResponse<T> {
  success: boolean
  message: string
  data?: T
  error?: string
}

export interface PaginationParams {
  page: number
  limit: number
  skip: number
}

// Application constants

export const SERVICES = [
  'Plumbing',
  'Electrician',
  'Carpenter',
  'Painter',
  'Cleaning',
  'AC Repair',
  'Appliance Repair',
  'Delivery',
  'Driver',
  'Packers & Movers',
  'Bike Mechanic',
  'Car Mechanic',
  'Mobile Repair',
  'Computer Repair',
  'Cook',
  'Maid',
  'Babysitter',
  'Elder Care',
  'Security Guard',
  'CCTV Installation',
  'Office Cleaning',
  'Helper Staff',
  'Warehouse Workers',
  'Photographer',
  'Decorator',
  'DJ',
]

export const STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

export const APP_NAME = 'ALL JOB MITRA'
export const APP_TAGLINE = 'Har Kaam Ka Mitr 🇮🇳'
export const APP_EMAIL = 'support@alljobmitra.com'
export const APP_PHONE = '+91 9423393167'
export const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000'

// Pagination defaults
export const DEFAULT_PAGE = 1
export const DEFAULT_LIMIT = 10
export const MAX_LIMIT = 100

// Validation constants
export const PASSWORD_MIN_LENGTH = 8
export const OTP_EXPIRY_MINUTES = 5
export const OTP_MAX_ATTEMPTS = 5
export const PHONE_PATTERN = /^[6-9]\d{9}$/
export const AADHAAR_PATTERN = /^\d{12}$/
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
export const PINCODE_PATTERN = /^\d{6}$/

// Worker status
export const WORKER_APPROVAL_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  BANNED: 'banned',
}

// Booking status
export const BOOKING_STATUS = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
}

// Distance constants
export const DEFAULT_SEARCH_RADIUS_KM = 10
export const MAX_SEARCH_RADIUS_KM = 50
export const NEARBY_WORKER_LIMIT = 50

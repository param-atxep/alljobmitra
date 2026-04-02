import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { OTPSchema, OTPVerificationSchema } from '@/lib/validation'
import { handleApiError, ValidationError, addMinutes, generateOTP } from '@/lib/utils'

// Send OTP
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Validate input
    const validatedData = OTPSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid phone number')
    }

    const { phone } = validatedData.data

    // Generate OTP
    const code = generateOTP()
    const expiresAt = addMinutes(new Date(), 5) // 5 minutes expiry

    // Save or update OTP in database
    await prisma.oTP.upsert({
      where: { phone },
      update: {
        code,
        expiresAt,
        attempts: 0,
      },
      create: {
        phone,
        code,
        expiresAt,
      },
    })

    // TODO: Send OTP via SMS (Twilio/Firebase)
    // For development, log the OTP
    console.log(`OTP for ${phone}: ${code}`)

    return NextResponse.json(
      {
        success: true,
        message: 'OTP sent successfully',
        // Remove in production - only for development
        ...(process.env.NODE_ENV === 'development' && { otp: code }),
      },
      { status: 200 }
    )
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      {
        success,
        message,
      },
      { status }
    )
  }
}

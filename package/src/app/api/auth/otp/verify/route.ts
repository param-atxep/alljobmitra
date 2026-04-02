import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { OTPVerificationSchema } from '@/lib/validation'
import { handleApiError, ValidationError, NotFoundError, isExpired } from '@/lib/utils'

// Verify OTP
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Validate input
    const validatedData = OTPVerificationSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid input data')
    }

    const { phone, code } = validatedData.data

    // Find OTP record
    const otpRecord = await prisma.oTP.findUnique({
      where: { phone },
    })

    if (!otpRecord) {
      throw new NotFoundError('OTP')
    }

    // Check if OTP is expired
    if (isExpired(otpRecord.expiresAt)) {
      throw new ValidationError('OTP has expired')
    }

    // Check if OTP code is correct
    if (otpRecord.code !== code) {
      // Increment attempts
      await prisma.oTP.update({
        where: { phone },
        data: { attempts: otpRecord.attempts + 1 },
      })

      // Block after 5 attempts
      if (otpRecord.attempts >= 5) {
        throw new ValidationError('Too many failed attempts. Please request a new OTP.')
      }

      throw new ValidationError('Invalid OTP')
    }

    // Mark OTP as verified
    await prisma.oTP.update({
      where: { phone },
      data: { verified: true },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'OTP verified successfully',
        data: {
          phone,
          verified: true,
        },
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

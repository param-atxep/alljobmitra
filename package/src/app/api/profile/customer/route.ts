import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { CustomerProfileSchema } from '@/lib/validation'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

// Create/Update customer profile
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    // Validate input
    const validatedData = CustomerProfileSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid profile data')
    }

    const { name, phone, address, city, state, pincode, latitude, longitude } = validatedData.data

    // Update user basic info
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name,
        phone,
        emailVerified: new Date(), // Mark as verified
      },
    })

    // Upsert customer profile
    const profile = await prisma.customerProfile.upsert({
      where: { userId: session.user.id },
      update: {
        address,
        city,
        state,
        pincode,
        latitude,
        longitude,
        isVerified: true,
      },
      create: {
        userId: session.user.id,
        address,
        city,
        state,
        pincode,
        latitude,
        longitude,
        isVerified: true,
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Profile created successfully',
        data: profile,
      },
      { status: 201 }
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

// Get customer profile
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const profile = await prisma.customerProfile.findUnique({
      where: { userId: session.user.id },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Profile fetched successfully',
        data: profile,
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

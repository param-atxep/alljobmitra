import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { WorkerProfileSchema } from '@/lib/validation'
import { handleApiError, UnauthorizedError, ValidationError, ConflictError } from '@/lib/utils'

// Create/Update worker profile with KYC
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    // Validate input
    const validatedData = WorkerProfileSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid profile data')
    }

    const {
      name,
      phone,
      aadhaarNumber,
      panNumber,
      aadhaarImage,
      panImage,
      selfieImage,
      address,
      city,
      state,
      pincode,
      latitude,
      longitude,
      referencePhone,
      skills,
      experience,
      hourlyRate,
    } = validatedData.data

    // Check for duplicate Aadhaar
    if (aadhaarNumber) {
      const existingAadhaar = await prisma.workerProfile.findUnique({
        where: { aadhaarNumber },
      })
      if (existingAadhaar && existingAadhaar.userId !== session.user.id) {
        throw new ConflictError('This Aadhaar number is already registered')
      }
    }

    // Check for duplicate PAN
    if (panNumber) {
      const existingPAN = await prisma.workerProfile.findUnique({
        where: { panNumber },
      })
      if (existingPAN && existingPAN.userId !== session.user.id) {
        throw new ConflictError('This PAN number is already registered')
      }
    }

    // Update user basic info
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name,
        phone,
        role: 'WORKER',
      },
    })

    // Upsert worker profile
    const profile = await prisma.workerProfile.upsert({
      where: { userId: session.user.id },
      update: {
        aadhaarNumber: aadhaarNumber || undefined,
        panNumber: panNumber || undefined,
        aadhaarImage: aadhaarImage || undefined,
        panImage: panImage || undefined,
        selfieImage: selfieImage || undefined,
        address,
        city,
        state,
        pincode,
        latitude,
        longitude,
        referencePhone: referencePhone || undefined,
        skills: skills ? JSON.stringify(skills) : undefined,
        experience: experience || undefined,
        hourlyRate,
      },
      create: {
        userId: session.user.id,
        aadhaarNumber: aadhaarNumber || undefined,
        panNumber: panNumber || undefined,
        aadhaarImage: aadhaarImage || undefined,
        panImage: panImage || undefined,
        selfieImage: selfieImage || undefined,
        address,
        city,
        state,
        pincode,
        latitude,
        longitude,
        referencePhone: referencePhone || undefined,
        skills: skills ? JSON.stringify(skills) : undefined,
        experience: experience || undefined,
        hourlyRate,
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Worker profile submitted for approval',
        data: {
          ...profile,
          skills: profile.skills ? JSON.parse(profile.skills) : [],
        },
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

// Get worker profile
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const profile = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!profile) {
      return NextResponse.json(
        {
          success: false,
          message: 'Worker profile not found',
        },
        { status: 404 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Profile fetched successfully',
        data: {
          ...profile,
          skills: profile.skills ? JSON.parse(profile.skills) : [],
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

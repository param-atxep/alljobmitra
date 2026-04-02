import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { BookingSchema } from '@/lib/validation'
import { handleApiError, UnauthorizedError, ValidationError, generateBookingNumber, calculatePagination } from '@/lib/utils'

// Get all bookings for current user
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const status = searchParams.get('status')

    const { skip, take } = calculatePagination(page, limit)

    const bookings = await prisma.booking.findMany({
      where: {
        OR: [
          { customerId: session.user.id },
          { workerId: session.user.id },
        ],
        ...(status && { status: status as any }),
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        worker: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        category: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    })

    const total = await prisma.booking.count({
      where: {
        OR: [
          { customerId: session.user.id },
          { workerId: session.user.id },
        ],
        ...(status && { status: status as any }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Bookings fetched successfully',
        data: bookings,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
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

// Create booking
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    // Validate input
    const validatedData = BookingSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid booking data')
    }

    const {
      title,
      description,
      categoryId,
      location,
      latitude,
      longitude,
      scheduledDate,
      budget,
      notes,
    } = validatedData.data

    // Verify category exists
    const category = await prisma.serviceCategory.findUnique({
      where: { id: categoryId },
    })

    if (!category) {
      throw new ValidationError('Invalid category')
    }

    // Create booking
    const booking = await prisma.booking.create({
      data: {
        bookingNumber: generateBookingNumber(),
        customerId: session.user.id,
        categoryId,
        title,
        description: description || null,
        location,
        latitude: latitude || null,
        longitude: longitude || null,
        scheduledDate: new Date(scheduledDate),
        budget: budget || null,
        notes: notes || null,
        // Assign to first available worker in the area
        // For now, leave unassigned
        workerId: '', // Will be assigned later
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Booking created successfully',
        data: booking,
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

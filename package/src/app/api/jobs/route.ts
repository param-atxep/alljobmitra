import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError, generateBookingNumber, addMinutes } from '@/lib/utils'

const CreateJobSchema = z.object({
  title: z.string().min(5),
  description: z.string().optional(),
  images: z.array(z.string().url()).optional(),
  categoryId: z.string().min(1),
  location: z.string().min(5),
  latitude: z.number(),
  longitude: z.number(),
  scheduledDate: z.string().datetime(),
  customerBudget: z.number().optional(),
  notes: z.string().optional(),
})

type CreateJobInput = z.infer<typeof CreateJobSchema>

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    // Validate input
    const validatedData = CreateJobSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid job data')
    }

    const {
      title,
      description,
      images,
      categoryId,
      location,
      latitude,
      longitude,
      scheduledDate,
      customerBudget,
      notes,
    } = validatedData.data

    // Verify category exists
    const category = await prisma.serviceCategory.findUnique({
      where: { id: categoryId },
    })

    if (!category) {
      throw new ValidationError('Invalid service category')
    }

    // Get service pricing
    const pricing = await prisma.servicePricing.findUnique({
      where: { categoryId },
    })

    const jobPrice = customerBudget || pricing?.basePrice || 0

    // Create job
    const job = await prisma.job.create({
      data: {
        jobNumber: generateBookingNumber(),
        customerId: session.user.id,
        categoryId,
        title,
        description: description || null,
        images: images ? JSON.stringify(images) : null,
        location,
        latitude,
        longitude,
        scheduledDate: new Date(scheduledDate),
        customerBudget: customerBudget || null,
        price: jobPrice,
        notes: notes || null,
        autoAssignAt: addMinutes(new Date(), 30), // Auto-cancel after 30 minutes if no acceptance
      },
      include: {
        category: true,
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
    })

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'JOB_CREATED',
        details: JSON.stringify({ jobId: job.id, category: category.name }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Job created successfully',
        data: {
          ...job,
          images: job.images ? JSON.parse(job.images) : [],
        },
      },
      { status: 201 }
    )
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

// Get jobs for customer
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    const skip = (page - 1) * limit

    const jobs = await prisma.job.findMany({
      where: {
        customerId: session.user.id,
        ...(status && { status: status as any }),
      },
      include: {
        category: true,
        worker: {
          select: {
            id: true,
            user: {
              select: {
                name: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    })

    const total = await prisma.job.count({
      where: {
        customerId: session.user.id,
        ...(status && { status: status as any }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Jobs fetched successfully',
        data: jobs.map((job) => ({
          ...job,
          images: job.images ? JSON.parse(job.images) : [],
        })),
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
      { success, message },
      { status }
    )
  }
}

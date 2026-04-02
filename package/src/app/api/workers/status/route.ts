import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

const UpdateWorkerStatusSchema = z.object({
  isOnline: z.boolean(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
})

type UpdateWorkerStatusInput = z.infer<typeof UpdateWorkerStatusSchema>

export async function PUT(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = UpdateWorkerStatusSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid request data')
    }

    const { isOnline, latitude, longitude } = validatedData.data

    // Get worker profile
    const worker = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!worker) {
      throw new ValidationError('Worker profile not found')
    }

    // Update or create worker status
    let status = await prisma.workerStatus.findUnique({
      where: { workerId: worker.id },
    })

    if (status) {
      status = await prisma.workerStatus.update({
        where: { workerId: worker.id },
        data: {
          isOnline,
          lastActiveAt: new Date(),
          ...(latitude && { latitude }),
          ...(longitude && { longitude }),
        },
      })
    } else {
      status = await prisma.workerStatus.create({
        data: {
          workerId: worker.id,
          isOnline,
          latitude: latitude || 0,
          longitude: longitude || 0,
        },
      })
    }

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: isOnline ? 'WORKER_ONLINE' : 'WORKER_OFFLINE',
        details: JSON.stringify({
          latitude,
          longitude,
        }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: `Worker status updated to ${isOnline ? 'online' : 'offline'}`,
        data: status,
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

// Get worker status
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const worker = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!worker) {
      throw new ValidationError('Worker profile not found')
    }

    const status = await prisma.workerStatus.findUnique({
      where: { workerId: worker.id },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Worker status fetched',
        data: status || {
          isOnline: false,
          lastActiveAt: null,
          latitude: 0,
          longitude: 0,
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

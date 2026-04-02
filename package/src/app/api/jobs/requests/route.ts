import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import {
  handleApiError,
  UnauthorizedError,
  ValidationError,
} from '@/lib/utils'

const SendJobRequestSchema = z.object({
  jobId: z.string().min(1),
  workerIds: z.array(z.string().min(1)).min(1), // Can send to multiple workers
})

type SendJobRequestInput = z.infer<typeof SendJobRequestSchema>

// Send job request to workers
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = SendJobRequestSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid request data')
    }

    const { jobId, workerIds } = validatedData.data

    // Verify job exists and belongs to user
    const job = await prisma.job.findUnique({
      where: { id: jobId },
    })

    if (!job) {
      throw new ValidationError('Job not found')
    }

    if (job.customerId !== session.user.id) {
      throw new UnauthorizedError('You can only send requests for your own jobs')
    }

    if (job.status !== 'SEARCHING') {
      throw new ValidationError(
        `Cannot send requests for "${job.status}" job`
      )
    }

    // Create job requests for each worker
    const jobRequests = await prisma.jobRequest.createMany({
      data: workerIds.map((workerId) => ({
        jobId,
        workerId,
        status: 'PENDING',
      })),
      skipDuplicates: true,
    })

    // Get worker details for notifications
    const workers = await prisma.workerProfile.findMany({
      where: { id: { in: workerIds } },
      include: {
        user: {
          select: {
            id: true,
            phone: true,
          },
        },
      },
    })

    // Create notifications for each worker
    await prisma.notification.createMany({
      data: workers.map((worker) => ({
        userId: worker.user.id,
        type: 'JOB_REQUEST',
        title: `New job request: ${job.title}`,
        message: `You have a new job request for ${job.title}`,
        relatedId: jobId,
        relatedType: 'JOB',
      })),
    })

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'JOB_REQUEST_SENT',
        details: JSON.stringify({ jobId, workerCount: workerIds.length }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: `Job request sent to ${jobRequests.count} workers`,
        data: {
          jobId,
          requestsSent: jobRequests.count,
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

// Get pending requests for a job
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const jobId = searchParams.get('jobId')

    if (!jobId) {
      throw new ValidationError('jobId parameter is required')
    }

    const requests = await prisma.jobRequest.findMany({
      where: { jobId },
      include: {
        worker: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                phone: true,
                image: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Job requests fetched',
        data: requests.map((req) => ({
          id: req.id,
          jobId: req.jobId,
          status: req.status,
          respondedAt: req.respondedAt,
          worker: {
            id: req.worker.id,
            userId: req.worker.user.id,
            name: req.worker.user.name,
            phone: req.worker.user.phone,
            image: req.worker.user.image,
            specialization: req.worker.specialization,
            yearsExperience: req.worker.yearsExperience,
          },
        })),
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

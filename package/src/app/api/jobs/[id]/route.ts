import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import {
  handleApiError,
  UnauthorizedError,
  ValidationError,
} from '@/lib/utils'

const UpdateJobStatusSchema = z.object({
  status: z.enum(['ON_THE_WAY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  notes: z.string().optional(),
})

type UpdateJobStatusInput = z.infer<typeof UpdateJobStatusSchema>

const STATUS_TRANSITIONS: Record<string, string[]> = {
  ASSIGNED: ['ON_THE_WAY', 'CANCELLED'],
  ON_THE_WAY: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  SEARCHING: ['CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const jobId = params.id
    const body = await req.json()

    const validatedData = UpdateJobStatusSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid request data')
    }

    const { status: newStatus, notes } = validatedData.data

    // Get job details
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { worker: true },
    })

    if (!job) {
      throw new ValidationError('Job not found')
    }

    // Verify user is the worker assigned to this job
    const worker = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!worker || job.workerId !== worker.id) {
      throw new UnauthorizedError('You are not assigned to this job')
    }

    // Check valid transition
    const allowedTransitions = STATUS_TRANSITIONS[job.status]
    if (!allowedTransitions.includes(newStatus)) {
      throw new ValidationError(
        `Cannot transition from "${job.status}" to "${newStatus}"`
      )
    }

    // Update job status
    const updatedJob = await prisma.job.update({
      where: { id: jobId },
      data: {
        status: newStatus,
      },
      include: { customer: true },
    })

    // Create history record
    await prisma.jobHistory.create({
      data: {
        jobId,
        status: newStatus,
        updatedBy: session.user.id,
        notes: notes || `Status changed to ${newStatus}`,
      },
    })

    // Update worker stats if completed
    if (newStatus === 'COMPLETED') {
      await prisma.workerProfile.update({
        where: { id: worker.id },
        data: {
          totalJobs: { increment: 1 },
          completedJobs: { increment: 1 },
        },
      })
    }

    // Send notification to customer based on status
    const notificationTitles: Record<string, string> = {
      ON_THE_WAY: 'Worker is on the way',
      IN_PROGRESS: 'Work has started',
      COMPLETED: 'Work completed',
      CANCELLED: 'Job cancelled',
    }

    const notificationMessages: Record<string, string> = {
      ON_THE_WAY: `Your worker is on the way for "${job.title}"`,
      IN_PROGRESS: `Work has started for "${job.title}"`,
      COMPLETED: `Work completed for "${job.title}". Please review and make payment.`,
      CANCELLED: `Job "${job.title}" has been cancelled`,
    }

    await prisma.notification.create({
      data: {
        userId: job.customerId,
        type: 'JOB_UPDATE',
        title: notificationTitles[newStatus],
        message: notificationMessages[newStatus],
        relatedId: jobId,
        relatedType: 'JOB',
      },
    })

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'JOB_STATUS_UPDATED',
        details: JSON.stringify({
          jobId,
          oldStatus: job.status,
          newStatus,
        }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: `Job status updated to ${newStatus}`,
        data: {
          jobId,
          status: updatedJob.status,
          updatedAt: updatedJob.updatedAt,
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

// Get job details
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const jobId = params.id

    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            image: true,
          },
        },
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
        category: true,
        history: {
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!job) {
      throw new ValidationError('Job not found')
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Job details fetched',
        data: {
          ...job,
          images: job.images ? JSON.parse(job.images) : [],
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

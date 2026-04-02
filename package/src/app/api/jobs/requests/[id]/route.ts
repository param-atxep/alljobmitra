import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import {
  handleApiError,
  UnauthorizedError,
  ValidationError,
} from '@/lib/utils'

const RespondToJobRequestSchema = z.object({
  jobRequestId: z.string().min(1),
  status: z.enum(['ACCEPTED', 'REJECTED']),
})

type RespondToJobRequestInput = z.infer<typeof RespondToJobRequestSchema>

export async function PUT(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = RespondToJobRequestSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid request data')
    }

    const { jobRequestId, status } = validatedData.data

    // Get job request
    const jobRequest = await prisma.jobRequest.findUnique({
      where: { id: jobRequestId },
      include: {
        job: true,
        worker: true,
      },
    })

    if (!jobRequest) {
      throw new ValidationError('Job request not found')
    }

    // Verify worker owns this request
    const worker = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!worker || worker.id !== jobRequest.workerId) {
      throw new UnauthorizedError(
        'You can only respond to your own job requests'
      )
    }

    if (jobRequest.status !== 'PENDING') {
      throw new ValidationError('This request has already been responded to')
    }

    if (status === 'ACCEPTED') {
      // Update job request
      await prisma.jobRequest.update({
        where: { id: jobRequestId },
        data: {
          status: 'ACCEPTED',
          respondedAt: new Date(),
        },
      })

      // Assign worker to job
      await prisma.job.update({
        where: { id: jobRequest.jobId },
        data: {
          workerId: jobRequest.workerId,
          status: 'ASSIGNED',
        },
      })

      // Reject all other requests for this job
      await prisma.jobRequest.updateMany({
        where: {
          jobId: jobRequest.jobId,
          id: { not: jobRequestId },
          status: 'PENDING',
        },
        data: {
          status: 'REJECTED',
          respondedAt: new Date(),
        },
      })

      // Create history record
      await prisma.jobHistory.create({
        data: {
          jobId: jobRequest.jobId,
          status: 'ASSIGNED',
          updatedBy: session.user.id,
          notes: `Worker ${worker.user?.name || 'Unknown'} accepted the job`,
        },
      })

      // Send notification to customer
      const job = jobRequest.job
      await prisma.notification.create({
        data: {
          userId: job.customerId,
          type: 'JOB_UPDATE',
          title: `Worker assigned to your job`,
          message: `${worker.user?.name || 'A worker'} has accepted your job request`,
          relatedId: jobRequest.jobId,
          relatedType: 'JOB',
        },
      })

      // Log action
      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: 'JOB_REQUEST_ACCEPTED',
          details: JSON.stringify({ jobId: jobRequest.jobId }),
        },
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Job request accepted',
          data: {
            jobId: jobRequest.jobId,
            status: 'ASSIGNED',
          },
        },
        { status: 200 }
      )
    } else {
      // Reject the request
      await prisma.jobRequest.update({
        where: { id: jobRequestId },
        data: {
          status: 'REJECTED',
          respondedAt: new Date(),
        },
      })

      // Log action
      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: 'JOB_REQUEST_REJECTED',
          details: JSON.stringify({ jobId: jobRequest.jobId }),
        },
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Job request rejected',
          data: {
            jobId: jobRequest.jobId,
            status: 'REJECTED',
          },
        },
        { status: 200 }
      )
    }
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

const CreateReviewSchema = z.object({
  jobId: z.string().min(1),
  rating: z.number().min(1).max(5),
  comment: z.string().max(500).optional(),
})

type CreateReviewInput = z.infer<typeof CreateReviewSchema>

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = CreateReviewSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid review data')
    }

    const { jobId, rating, comment } = validatedData.data

    // Get job details
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        worker: {
          select: {
            id: true,
            userId: true,
          },
        },
      },
    })

    if (!job) {
      throw new ValidationError('Job not found')
    }

    if (job.status !== 'COMPLETED') {
      throw new ValidationError('Can only review completed jobs')
    }

    // Determine reviewer and reviewee
    let review

    // If user is customer, create review for worker
    if (job.customerId === session.user.id) {
      if (!job.worker) {
        throw new ValidationError('No worker assigned to this job')
      }

      // Check if already reviewed
      const exists = await prisma.review.findFirst({
        where: {
          jobId,
          customerId: session.user.id,
        },
      })

      if (exists) {
        throw new ValidationError('You have already reviewed this job')
      }

      review = await prisma.review.create({
        data: {
          jobId,
          customerId: session.user.id,
          workerId: job.worker.id,
          rating,
          comment: comment || null,
        },
      })

      // Update worker rating
      const allReviews = await prisma.review.findMany({
        where: { workerId: job.worker.id },
      })

      const avgRating =
        allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length

      // Create or update rating
      await prisma.rating.upsert({
        where: {
          workerId_customerId: {
            workerId: job.worker.id,
            customerId: session.user.id,
          },
        },
        create: {
          workerId: job.worker.id,
          customerId: session.user.id,
          rating,
          comment: comment || null,
        },
        update: {
          rating,
          comment: comment || null,
        },
      })

      // Send notification to worker
      await prisma.notification.create({
        data: {
          userId: job.worker.userId,
          type: 'JOB_UPDATE',
          title: 'New review received',
          message: `You received a ${rating} star review for job "${job.title}"`,
          relatedId: jobId,
          relatedType: 'JOB',
        },
      })
    } else if (job.workerId) {
      // If user is worker, create review for customer
      const worker = await prisma.workerProfile.findUnique({
        where: { userId: session.user.id },
      })

      if (!worker || job.workerId !== worker.id) {
        throw new UnauthorizedError(
          'You are not assigned to this job'
        )
      }

      // Check if already reviewed
      const exists = await prisma.review.findFirst({
        where: {
          jobId,
          workerId: worker.id,
        },
      })

      if (exists) {
        throw new ValidationError('You have already reviewed this job')
      }

      review = await prisma.review.create({
        data: {
          jobId,
          customerId: job.customerId,
          workerId: worker.id,
          rating,
          comment: comment || null,
        },
      })

      // Send notification to customer
      await prisma.notification.create({
        data: {
          userId: job.customerId,
          type: 'JOB_UPDATE',
          title: 'Worker review',
          message: `${worker.user?.name || 'Your worker'} left you a ${rating} star review`,
          relatedId: jobId,
          relatedType: 'JOB',
        },
      })
    } else {
      throw new UnauthorizedError('Invalid reviewer')
    }

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'REVIEW_CREATED',
        details: JSON.stringify({ jobId, rating }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Review submitted successfully',
        data: review,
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

// Get reviews for a job
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const jobId = searchParams.get('jobId')
    const workerId = searchParams.get('workerId')

    if (!jobId && !workerId) {
      throw new ValidationError('jobId or workerId parameter is required')
    }

    const reviews = await prisma.review.findMany({
      where: {
        ...(jobId && { jobId }),
        ...(workerId && { workerId }),
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
        worker: {
          select: {
            id: true,
            user: {
              select: {
                name: true,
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
        message: 'Reviews fetched successfully',
        data: reviews,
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

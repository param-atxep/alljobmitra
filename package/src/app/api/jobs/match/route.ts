import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import {
  handleApiError,
  ValidationError,
  calculateDistance,
} from '@/lib/utils'

const MatchJobSchema = z.object({
  jobId: z.string().min(1),
  radius: z.number().default(10), // in kilometers
  limit: z.number().default(10), // max workers to return
})

type MatchJobInput = z.infer<typeof MatchJobSchema>

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Validate input
    const validatedData = MatchJobSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid request data')
    }

    const { jobId, radius, limit } = validatedData.data

    // Get job details
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        category: true,
      },
    })

    if (!job) {
      throw new ValidationError('Job not found')
    }

    // Get all workers with this service
    const workers = await prisma.workerProfile.findMany({
      where: {
        isApproved: true,
        services: {
          some: {
            id: job.categoryId,
          },
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            image: true,
          },
        },
        status: true,
        ratings: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    // Filter by distance and calculate distance
    const matchedWorkers = workers
      .map((worker) => {
        const distance = calculateDistance(
          job.latitude,
          job.longitude,
          worker.latitude || 0,
          worker.longitude || 0
        )

        return {
          worker,
          distance,
          isOnline: worker.status?.isOnline || false,
          averageRating:
            worker.ratings.length > 0
              ? worker.ratings.reduce((sum, r) => sum + r.rating, 0) /
                worker.ratings.length
              : 0,
        }
      })
      .filter((w) => w.distance <= radius)
      .sort((a, b) => {
        // Sort by: online status first, then rating, then distance
        if (a.isOnline !== b.isOnline) {
          return a.isOnline ? -1 : 1
        }
        if (a.averageRating !== b.averageRating) {
          return b.averageRating - a.averageRating
        }
        return a.distance - b.distance
      })
      .slice(0, limit)

    return NextResponse.json(
      {
        success: true,
        message: 'Matched workers found',
        data: matchedWorkers.map(({ worker, distance, isOnline, averageRating }) => ({
          workerId: worker.id,
          userId: worker.user.id,
          name: worker.user.name,
          phone: worker.user.phone,
          image: worker.user.image,
          specialization: worker.specialization,
          bio: worker.bio,
          distance: parseFloat(distance.toFixed(2)),
          isOnline,
          averageRating: parseFloat(averageRating.toFixed(2)),
          totalRatings: worker.ratings.length,
          yearsExperience: worker.yearsExperience,
          totalJobs: worker.totalJobs,
          completedJobs: worker.completedJobs,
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

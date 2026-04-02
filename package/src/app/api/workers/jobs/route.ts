import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const { searchParams } = new URL(req.url)
    const tab = searchParams.get('tab') || 'pending' // pending, active, completed
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    const skip = (page - 1) * limit

    // Get worker profile
    const worker = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!worker) {
      throw new ValidationError('Worker profile not found')
    }

    let queryData
    let countData

    if (tab === 'pending') {
      // Pending job requests
      queryData = await prisma.jobRequest.findMany({
        where: {
          workerId: worker.id,
          status: 'PENDING',
        },
        include: {
          job: {
            include: {
              customer: {
                select: {
                  name: true,
                  phone: true,
                  image: true,
                },
              },
              category: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      })

      countData = await prisma.jobRequest.count({
        where: {
          workerId: worker.id,
          status: 'PENDING',
        },
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Pending job requests fetched',
          data: queryData.map((req) => ({
            requestId: req.id,
            jobId: req.job.id,
            jobNumber: req.job.jobNumber,
            title: req.job.title,
            description: req.job.description,
            category: req.job.category.name,
            location: req.job.location,
            price: req.job.price,
            status: req.status,
            createdAt: req.createdAt,
            customer: req.job.customer,
            images: req.job.images ? JSON.parse(req.job.images) : [],
          })),
          pagination: {
            page,
            limit,
            total: countData,
            pages: Math.ceil(countData / limit),
          },
        },
        { status: 200 }
      )
    } else if (tab === 'active') {
      // Active jobs (assigned, on-the-way, in-progress)
      queryData = await prisma.job.findMany({
        where: {
          workerId: worker.id,
          status: {
            in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
          },
        },
        include: {
          customer: {
            select: {
              name: true,
              phone: true,
              image: true,
            },
          },
          category: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      })

      countData = await prisma.job.count({
        where: {
          workerId: worker.id,
          status: {
            in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
          },
        },
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Active jobs fetched',
          data: queryData.map((job) => ({
            jobId: job.id,
            jobNumber: job.jobNumber,
            title: job.title,
            description: job.description,
            category: job.category.name,
            location: job.location,
            price: job.price,
            status: job.status,
            createdAt: job.createdAt,
            scheduledDate: job.scheduledDate,
            customer: job.customer,
            images: job.images ? JSON.parse(job.images) : [],
          })),
          pagination: {
            page,
            limit,
            total: countData,
            pages: Math.ceil(countData / limit),
          },
        },
        { status: 200 }
      )
    } else if (tab === 'completed') {
      // Completed jobs
      queryData = await prisma.job.findMany({
        where: {
          workerId: worker.id,
          status: 'COMPLETED',
        },
        include: {
          customer: {
            select: {
              name: true,
              phone: true,
              image: true,
            },
          },
          category: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      })

      countData = await prisma.job.count({
        where: {
          workerId: worker.id,
          status: 'COMPLETED',
        },
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Completed jobs fetched',
          data: queryData.map((job) => ({
            jobId: job.id,
            jobNumber: job.jobNumber,
            title: job.title,
            description: job.description,
            category: job.category.name,
            location: job.location,
            price: job.price,
            status: job.status,
            createdAt: job.createdAt,
            completedAt: job.updatedAt,
            customer: job.customer,
            images: job.images ? JSON.parse(job.images) : [],
          })),
          pagination: {
            page,
            limit,
            total: countData,
            pages: Math.ceil(countData / limit),
          },
        },
        { status: 200 }
      )
    }

    throw new ValidationError('Invalid tab parameter')
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

// Get worker stats
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const worker = await prisma.workerProfile.findUnique({
      where: { userId: session.user.id },
      include: {
        ratings: true,
      },
    })

    if (!worker) {
      throw new ValidationError('Worker profile not found')
    }

    // Get stats
    const totalJobs = await prisma.job.count({
      where: { workerId: worker.id },
    })

    const completedJobs = await prisma.job.count({
      where: {
        workerId: worker.id,
        status: 'COMPLETED',
      },
    })

    const activeJobs = await prisma.job.count({
      where: {
        workerId: worker.id,
        status: {
          in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
        },
      },
    })

    const pendingRequests = await prisma.jobRequest.count({
      where: {
        workerId: worker.id,
        status: 'PENDING',
      },
    })

    const totalEarnings = await prisma.payment.aggregate({
      where: {
        workerId: worker.id,
        status: 'COMPLETED',
      },
      _sum: {
        amount: true,
      },
    })

    const averageRating =
      worker.ratings.length > 0
        ? worker.ratings.reduce((sum, r) => sum + r.rating, 0) /
          worker.ratings.length
        : 0

    return NextResponse.json(
      {
        success: true,
        message: 'Worker stats fetched',
        data: {
          totalJobs,
          completedJobs,
          activeJobs,
          pendingRequests,
          totalEarnings: totalEarnings._sum.amount || 0,
          averageRating: parseFloat(averageRating.toFixed(2)),
          totalRatings: worker.ratings.length,
          yearsExperience: worker.yearsExperience,
          isOnline: (await prisma.workerStatus.findUnique({
            where: { workerId: worker.id },
          }))?.isOnline || false,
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

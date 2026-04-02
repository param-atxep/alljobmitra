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
    const tab = searchParams.get('tab') || 'active' // active, searching, completed
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    const skip = (page - 1) * limit

    let whereClause: any = {
      customerId: session.user.id,
    }

    let queryData
    let countData

    if (tab === 'active') {
      whereClause.status = {
        in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
      }
    } else if (tab === 'searching') {
      whereClause.status = 'SEARCHING'
    } else if (tab === 'completed') {
      whereClause.status = 'COMPLETED'
    }

    queryData = await prisma.job.findMany({
      where: whereClause,
      include: {
        category: true,
        worker: {
          include: {
            user: {
              select: {
                name: true,
                phone: true,
                image: true,
              },
            },
          },
        },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    })

    countData = await prisma.job.count({ where: whereClause })

    return NextResponse.json(
      {
        success: true,
        message: `${tab} jobs fetched`,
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
          worker: job.worker
            ? {
                id: job.worker.id,
                name: job.worker.user.name,
                phone: job.worker.user.phone,
                image: job.worker.user.image,
                specialization: job.worker.specialization,
              }
            : null,
          paymentStatus:
            job.payments.length > 0 ? job.payments[0].status : 'PENDING',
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
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

// Get customer stats
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const customer = await prisma.customerProfile.findUnique({
      where: { userId: session.user.id },
    })

    if (!customer) {
      throw new ValidationError('Customer profile not found')
    }

    // Get stats
    const totalJobs = await prisma.job.count({
      where: { customerId: session.user.id },
    })

    const completedJobs = await prisma.job.count({
      where: {
        customerId: session.user.id,
        status: 'COMPLETED',
      },
    })

    const activeJobs = await prisma.job.count({
      where: {
        customerId: session.user.id,
        status: {
          in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
        },
      },
    })

    const searchingJobs = await prisma.job.count({
      where: {
        customerId: session.user.id,
        status: 'SEARCHING',
      },
    })

    const totalSpent = await prisma.payment.aggregate({
      where: {
        customerId: session.user.id,
        status: 'COMPLETED',
      },
      _sum: {
        amount: true,
      },
    })

    // Get recent jobs
    const recentJobs = await prisma.job.findMany({
      where: { customerId: session.user.id },
      include: {
        category: true,
        worker: {
          select: {
            user: {
              select: { name: true, image: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Customer stats fetched',
        data: {
          totalJobs,
          completedJobs,
          activeJobs,
          searchingJobs,
          totalSpent: totalSpent._sum.amount || 0,
          recentJobs: recentJobs.map((job) => ({
            jobId: job.id,
            title: job.title,
            status: job.status,
            category: job.category.name,
            worker: job.worker?.user?.name,
            createdAt: job.createdAt,
          })),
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

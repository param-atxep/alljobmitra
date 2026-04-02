import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    // Get user role to determine dashboard type
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        email: true,
        name: true,
        role: true,
      },
    })

    if (!user) {
      throw new ValidationError('User not found')
    }

    let dashboardData: any = {
      userRole: user.role,
      userName: user.name,
      userEmail: user.email,
    }

    if (user.role === 'CUSTOMER') {
      // Get customer dashboard data
      const customer = await prisma.customerProfile.findUnique({
        where: { userId: session.user.id },
      })

      const totalJobs = await prisma.job.count({
        where: { customerId: session.user.id },
      })

      const activeJobs = await prisma.job.count({
        where: {
          customerId: session.user.id,
          status: {
            in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
          },
        },
      })

      const completedJobs = await prisma.job.count({
        where: {
          customerId: session.user.id,
          status: 'COMPLETED',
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
        _sum: { amount: true },
      })

      const unreadNotifications = await prisma.notification.count({
        where: {
          userId: session.user.id,
          isRead: false,
        },
      })

      const recentJobs = await prisma.job.findMany({
        where: { customerId: session.user.id },
        include: {
          category: true,
          worker: {
            select: {
              user: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      })

      dashboardData.customer = {
        address: customer?.address,
        city: customer?.city,
        totalJobs,
        activeJobs,
        completedJobs,
        searchingJobs,
        totalSpent: totalSpent._sum.amount || 0,
        unreadNotifications,
        recentJobs: recentJobs.map((job) => ({
          id: job.id,
          title: job.title,
          status: job.status,
          category: job.category.name,
          worker: job.worker?.user?.name || 'Waiting for worker',
        })),
      }
    } else if (user.role === 'WORKER') {
      // Get worker dashboard data
      const worker = await prisma.workerProfile.findUnique({
        where: { userId: session.user.id },
        include: { ratings: true, status: true },
      })

      if (!worker) {
        throw new ValidationError('Worker profile not found')
      }

      const totalJobs = await prisma.job.count({
        where: { workerId: worker.id },
      })

      const activeJobs = await prisma.job.count({
        where: {
          workerId: worker.id,
          status: {
            in: ['ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS'],
          },
        },
      })

      const completedJobs = await prisma.job.count({
        where: {
          workerId: worker.id,
          status: 'COMPLETED',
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
        _sum: { amount: true },
      })

      const averageRating =
        worker.ratings.length > 0
          ? worker.ratings.reduce((sum, r) => sum + r.rating, 0) /
            worker.ratings.length
          : 0

      const unreadNotifications = await prisma.notification.count({
        where: {
          userId: session.user.id,
          isRead: false,
        },
      })

      dashboardData.worker = {
        specialization: worker.specialization,
        yearsExperience: worker.yearsExperience,
        bio: worker.bio,
        isApproved: worker.isApproved,
        isOnline: worker.status?.isOnline || false,
        totalJobs,
        activeJobs,
        completedJobs,
        pendingRequests,
        totalEarnings: totalEarnings._sum.amount || 0,
        averageRating: parseFloat(averageRating.toFixed(2)),
        totalRatings: worker.ratings.length,
        unreadNotifications,
      }
    } else if (user.role === 'ADMIN') {
      // Get admin dashboard data
      const totalUsers = await prisma.user.count()
      const totalWorkers = await prisma.workerProfile.count()
      const totalCustomers = await prisma.customerProfile.count()
      const totalJobs = await prisma.job.count()
      const completedJobs = await prisma.job.count({
        where: { status: 'COMPLETED' },
      })
      const totalRevenue = await prisma.payment.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { amount: true },
      })

      const pendingWorkerApprovals = await prisma.workerProfile.count({
        where: { isApproved: false },
      })

      dashboardData.admin = {
        totalUsers,
        totalWorkers,
        totalCustomers,
        totalJobs,
        completedJobs,
        totalRevenue: totalRevenue._sum.amount || 0,
        pendingWorkerApprovals,
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Dashboard data fetched',
        data: dashboardData,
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

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

const MarkNotificationSchema = z.object({
  notificationId: z.string().optional(),
  markAllAsRead: z.boolean().optional(),
})

type MarkNotificationInput = z.infer<typeof MarkNotificationSchema>

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const { searchParams } = new URL(req.url)
    const unreadOnly = searchParams.get('unreadOnly') === 'true'
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    const skip = (page - 1) * limit

    const notifications = await prisma.notification.findMany({
      where: {
        userId: session.user.id,
        ...(unreadOnly && { isRead: false }),
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    })

    const total = await prisma.notification.count({
      where: {
        userId: session.user.id,
        ...(unreadOnly && { isRead: false }),
      },
    })

    const unreadCount = await prisma.notification.count({
      where: {
        userId: session.user.id,
        isRead: false,
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Notifications fetched',
        data: notifications,
        unreadCount,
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

// Mark notification as read
export async function PUT(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = MarkNotificationSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid request data')
    }

    const { notificationId, markAllAsRead } = validatedData.data

    if (markAllAsRead) {
      // Mark all notifications as read
      const result = await prisma.notification.updateMany({
        where: {
          userId: session.user.id,
          isRead: false,
        },
        data: {
          isRead: true,
        },
      })

      return NextResponse.json(
        {
          success: true,
          message: `Marked ${result.count} notifications as read`,
          data: { updatedCount: result.count },
        },
        { status: 200 }
      )
    }

    if (notificationId) {
      // Mark single notification as read
      const notification = await prisma.notification.findUnique({
        where: { id: notificationId },
      })

      if (!notification) {
        throw new ValidationError('Notification not found')
      }

      if (notification.userId !== session.user.id) {
        throw new UnauthorizedError(
          'You can only mark your own notifications as read'
        )
      }

      const updated = await prisma.notification.update({
        where: { id: notificationId },
        data: { isRead: true },
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Notification marked as read',
          data: updated,
        },
        { status: 200 }
      )
    }

    throw new ValidationError('notificationId or markAllAsRead is required')
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      { success, message },
      { status }
    )
  }
}

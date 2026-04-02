import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

const SendMessageSchema = z.object({
  jobId: z.string().optional(),
  bookingId: z.string().optional(),
  recipientId: z.string().min(1),
  content: z.string().min(1).max(1000),
})

type SendMessageInput = z.infer<typeof SendMessageSchema>

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    const validatedData = SendMessageSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid message data')
    }

    const { jobId, bookingId, recipientId, content } = validatedData.data

    if (!jobId && !bookingId) {
      throw new ValidationError('Either jobId or bookingId is required')
    }

    // Verify recipient exists
    const recipient = await prisma.user.findUnique({
      where: { id: recipientId },
    })

    if (!recipient) {
      throw new ValidationError('Recipient not found')
    }

    // Create message
    const message = await prisma.message.create({
      data: {
        senderId: session.user.id,
        recipientId,
        jobId: jobId || null,
        bookingId: bookingId || null,
        content,
        isRead: false,
      },
    })

    // Create notification
    await prisma.notification.create({
      data: {
        userId: recipientId,
        type: 'MESSAGE',
        title: 'New message',
        message: `You have a new message`,
        relatedId: message.id,
        relatedType: 'MESSAGE',
      },
    })

    // Log action
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'MESSAGE_SENT',
        details: JSON.stringify({ jobId, bookingId, recipientId }),
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Message sent successfully',
        data: message,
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

// Get messages for a job/booking
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const { searchParams } = new URL(req.url)
    const jobId = searchParams.get('jobId')
    const bookingId = searchParams.get('bookingId')
    const otherUserId = searchParams.get('otherUserId')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    if (!jobId && !bookingId && !otherUserId) {
      throw new ValidationError(
        'jobId, bookingId, or otherUserId parameter is required'
      )
    }

    const skip = (page - 1) * limit

    // Build where clause
    const whereClause: any = {
      OR: [
        {
          senderId: session.user.id,
          recipientId: otherUserId || undefined,
        },
        {
          recipientId: session.user.id,
          senderId: otherUserId || undefined,
        },
      ],
    }

    if (jobId) {
      whereClause.jobId = jobId
    } else if (bookingId) {
      whereClause.bookingId = bookingId
    }

    const messages = await prisma.message.findMany({
      where: whereClause,
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
        recipient: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      skip,
      take: limit,
    })

    const total = await prisma.message.count({ where: whereClause })

    // Mark messages as read
    await prisma.message.updateMany({
      where: {
        ...whereClause,
        recipientId: session.user.id,
        isRead: false,
      },
      data: { isRead: true },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Messages fetched successfully',
        data: messages,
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

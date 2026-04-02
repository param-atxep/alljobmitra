import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { RoleSelectionSchema } from '@/lib/validation'
import { handleApiError, UnauthorizedError, ValidationError } from '@/lib/utils'

export async function POST(req: NextRequest) {
  try {
    // Check authentication
    const session = await auth()
    if (!session?.user?.id) {
      throw new UnauthorizedError('You must be logged in')
    }

    const body = await req.json()

    // Validate input
    const validatedData = RoleSelectionSchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid role selection')
    }

    const { role } = validatedData.data

    // Update user role
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: { role },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Role selected successfully',
        data: {
          userId: user.id,
          role: user.role,
        },
      },
      { status: 200 }
    )
  } catch (error) {
    const { success, message, status } = handleApiError(error)
    return NextResponse.json(
      {
        success,
        message,
      },
      { status }
    )
  }
}

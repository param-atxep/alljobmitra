import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { ServiceCategorySchema } from '@/lib/validation'
import { handleApiError, ValidationError } from '@/lib/utils'

// Get all service categories
export async function GET(req: NextRequest) {
  try {
    const categories = await prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Categories fetched successfully',
        data: categories,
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

// Create service category (admin only)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Validate input
    const validatedData = ServiceCategorySchema.safeParse(body)
    if (!validatedData.success) {
      throw new ValidationError('Invalid category data')
    }

    const { name, slug, icon, description } = validatedData.data

    // Create category
    const category = await prisma.serviceCategory.create({
      data: {
        name,
        slug,
        icon: icon || null,
        description: description || null,
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Category created successfully',
        data: category,
      },
      { status: 201 }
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

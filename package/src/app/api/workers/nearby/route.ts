import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { handleApiError, ValidationError, calculateDistance, calculatePagination, getPaginationInfo } from '@/lib/utils'

// Get nearby workers
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const lat = parseFloat(searchParams.get('lat') || '0')
    const lng = parseFloat(searchParams.get('lng') || '0')
    const radius = parseFloat(searchParams.get('radius') || '10') // Default 10 km
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    if (!lat || !lng) {
      throw new ValidationError('Latitude and longitude are required')
    }

    // Get all approved workers with coordinates
    const workers = await prisma.workerProfile.findMany({
      where: {
        isApproved: true,
        isBanned: false,
        latitude: { not: null },
        longitude: { not: null },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            image: true,
          },
        },
      },
    })

    // Filter by distance and convert skills
    const nearbyWorkers = workers
      .map((worker) => {
        const distance = calculateDistance(
          lat,
          lng,
          worker.latitude!,
          worker.longitude!
        )
        return {
          ...worker,
          distance,
          skills: worker.skills ? JSON.parse(worker.skills) : [],
        }
      })
      .filter((worker) => worker.distance <= radius)
      .sort((a, b) => a.distance - b.distance)

    // Apply pagination
    const { skip, take } = calculatePagination(page, limit)
    const paginatedWorkers = nearbyWorkers.slice(skip, skip + take)
    const pagination = getPaginationInfo(page, limit, nearbyWorkers.length)

    return NextResponse.json(
      {
        success: true,
        message: 'Nearby workers fetched successfully',
        data: paginatedWorkers,
        pagination,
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

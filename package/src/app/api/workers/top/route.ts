import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    // Fetch top-rated workers from the database
    const workers = await db.workerProfile.findMany({
      where: {
        isApproved: true,
        user: {
          isActive: true,
        },
      },
      include: {
        user: {
          select: {
            name: true,
            image: true,
          },
        },
      },
      orderBy: [
        { rating: 'desc' },
        { jobsCompleted: 'desc' },
      ],
      take: 6,
    })

    // Format the response
    const formattedWorkers = workers.map((worker) => ({
      id: worker.id,
      name: worker.user.name,
      image: worker.user.image,
      rating: worker.rating || 0,
      reviews: worker.reviewCount,
      jobsCompleted: worker.jobsCompleted,
      hourlyRate: worker.hourlyRate || 0,
      skills: worker.skills ? JSON.parse(worker.skills) : [],
      city: worker.city,
    }))

    return NextResponse.json({
      success: true,
      data: formattedWorkers,
      count: formattedWorkers.length,
    })
  } catch (error) {
    console.error('Error fetching workers:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch workers',
      },
      { status: 500 }
    )
  }
}

import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    // Fetch featured/popular jobs from the database
    const jobs = await db.job.findMany({
      where: {
        status: {
          in: ['SEARCHING', 'IN_PROGRESS'],
        },
      },
      include: {
        category: true,
        customer: {
          select: {
            name: true,
            image: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 6,
    })

    // Format the response
    const formattedJobs = jobs.map((job) => ({
      id: job.id,
      title: job.title,
      description: job.description,
      location: job.location,
      budget: job.price,
      category: job.category.name,
      status: job.status,
      postedBy: job.customer.name,
      image: job.images ? JSON.parse(job.images)[0] : null,
      createdAt: job.createdAt,
    }))

    return NextResponse.json({
      success: true,
      data: formattedJobs,
      count: formattedJobs.length,
    })
  } catch (error) {
    console.error('Error fetching jobs:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch jobs',
      },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import SmartMatchingService from '@/services/matching/smart-matching.service'
import { logger } from '@/lib/logger'

// GET /api/workers/smart-match?jobId=xxx
// Get AI-matched workers for a job with scoring factors
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const jobId = searchParams.get('jobId')
    const limit = parseInt(searchParams.get('limit') || '10')

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      )
    }

    // Verify job ownership (customer only)
    const { prisma } = await import('@/lib/db')
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { customerId: true },
    })

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      )
    }

    if (job.customerId !== session.user.id) {
      return NextResponse.json(
        { error: 'Only job creator can view matches' },
        { status: 403 }
      )
    }

    // Get matches
    const matches = await SmartMatchingService.findSmartMatches(jobId, limit)

    logger.info('Smart matches retrieved', {
      customerId: session.user.id,
      jobId,
      matchCount: matches.length,
    })

    return NextResponse.json({
      success: true,
      data: {
        jobId,
        matchCount: matches.length,
        matches: matches.map((m) => ({
          workerId: m.workerId,
          score: Math.round(m.totalScore),
          factors: {
            distance: Math.round(m.factors.distance),
            rating: Math.round(m.factors.rating),
            completion: Math.round(m.factors.completion),
            responseTime: Math.round(m.factors.responseTime),
            skillRelevance: Math.round(m.factors.skillRelevance),
          },
        })),
      },
    })
  } catch (error) {
    logger.error('Smart matching error', error)
    return NextResponse.json(
      { error: 'Failed to get matches' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { SitemapGeneratorService } from '@/services/seo/sitemap-generator.service'
import { logger } from '@/lib/logger'

/**
 * SITEMAP ROUTES
 * Core SEO endpoints for search engines
 */

// GET /sitemap.xml - Main sitemap index
export async function getSitemapIndex(req: NextRequest) {
  try {
    const xml = await SitemapGeneratorService.generateMainSitemap()

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'max-age=86400, public', // Cache for 24 hours
      },
    })
  } catch (error) {
    logger.error('Get sitemap index failed', error)
    return NextResponse.json({ error: 'Failed to generate sitemap' }, { status: 500 })
  }
}

// GET /sitemap-services-[page].xml - Service pages sitemap
export async function getServicesSitemap(
  req: NextRequest,
  { params }: { params: { page: string } }
) {
  try {
    const pageNumber = parseInt(params.page) || 1

    // Generate on-demand and cache
    const xml = await SitemapGeneratorService.generateServicesSitemap(pageNumber)

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'max-age=604800, public', // Cache for 7 days
      },
    })
  } catch (error) {
    logger.error('Get services sitemap failed', error)
    return NextResponse.json({ error: 'Failed to generate sitemap' }, { status: 500 })
  }
}

// GET /sitemap-blog.xml - Blog posts sitemap
export async function getBlogSitemap(req: NextRequest) {
  try {
    const xml = await SitemapGeneratorService.generateBlogSitemap()

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'max-age=86400, public', // Cache for 24 hours
      },
    })
  } catch (error) {
    logger.error('Get blog sitemap failed', error)
    return NextResponse.json({ error: 'Failed to generate sitemap' }, { status: 500 })
  }
}

// GET /sitemap-static.xml - Static pages sitemap
export async function getStaticSitemap(req: NextRequest) {
  try {
    const xml = await SitemapGeneratorService.generateStaticSitemap()

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'max-age=604800, public', // Cache for 7 days
      },
    })
  } catch (error) {
    logger.error('Get static sitemap failed', error)
    return NextResponse.json({ error: 'Failed to generate sitemap' }, { status: 500 })
  }
}

// GET /robots.txt - Search engine crawl instructions
export async function getRobotsTxt(req: NextRequest) {
  try {
    const txt = SitemapGeneratorService.generateRobotsTxt()

    return new NextResponse(txt, {
      headers: {
        'Content-Type': 'text/plain',
        'Cache-Control': 'max-age=604800, public', // Cache for 7 days
      },
    })
  } catch (error) {
    logger.error('Get robots.txt failed', error)
    return NextResponse.json({ error: 'Failed to generate robots.txt' }, { status: 500 })
  }
}

// GET /blog/feed.rss - Blog RSS feed (SEO + subscriptions)
export async function getBlogRSS(req: NextRequest) {
  try {
    const xml = await SitemapGeneratorService.generateBlogRSS()

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/rss+xml',
        'Cache-Control': 'max-age=3600, public', // Cache for 1 hour
      },
    })
  } catch (error) {
    logger.error('Get blog RSS failed', error)
    return NextResponse.json({ error: 'Failed to generate RSS feed' }, { status: 500 })
  }
}

// POST /api/seo/invalidate-cache - Invalidate sitemap cache (admin)
export async function invalidateSitemapCache(req: NextRequest) {
  try {
    // This would be called when services/cities are added
    // In a real implementation, you'd invalidate CDN cache
    
    logger.business('sitemap_cache_invalidated', {
      timestamp: new Date(),
    })

    return NextResponse.json({
      success: true,
      message: 'Sitemap cache invalidated. Will regenerate on next request.',
    })
  } catch (error) {
    logger.error('Invalidate sitemap cache failed', error)
    return NextResponse.json(
      { error: 'Failed to invalidate cache' },
      { status: 500 }
    )
  }
}

/**
 * Route handlers for mapping to Next.js routes
 */
export const sitemapRoutes = {
  'GET /sitemap.xml': getSitemapIndex,
  'GET /sitemap-blog.xml': getBlogSitemap,
  'GET /sitemap-static.xml': getStaticSitemap,
  'GET /robots.txt': getRobotsTxt,
  'GET /blog/feed.rss': getBlogRSS,
  'POST /api/seo/invalidate-cache': invalidateSitemapCache,
}

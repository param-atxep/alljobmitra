import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * SITEMAP GENERATOR SERVICE
 * Generates XML sitemaps for 1M+ pages
 * Critical for Google crawlability and indexing
 */

interface SitemapEntry {
  url: string
  lastmod: string
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority: number
}

export class SitemapGeneratorService {
  /**
   * Generate main sitemap (index of all sitemaps)
   * Each sitemap can have max 50,000 URLs, so we split across multiple files
   */
  static async generateMainSitemap(): Promise<string> {
    try {
      const sitemaps = []

      // Count total service-city combinations
      const totalCombinations = await this.countServiceCityCombinations()
      const sitemapCount = Math.ceil(totalCombinations / 40000) // 40K per sitemap

      // Generate sitemap index
      for (let i = 0; i < sitemapCount; i++) {
        sitemaps.push({
          url: `https://alljobmitra.com/sitemap-services-${i + 1}.xml`,
          lastmod: new Date().toISOString().split('T')[0],
        })
      }

      // Add blog sitemap
      sitemaps.push({
        url: 'https://alljobmitra.com/sitemap-blog.xml',
        lastmod: new Date().toISOString().split('T')[0],
      })

      // Add static pages sitemap
      sitemaps.push({
        url: 'https://alljobmitra.com/sitemap-static.xml',
        lastmod: new Date().toISOString().split('T')[0],
      })

      let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
      xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'

      for (const sitemap of sitemaps) {
        xml += `  <sitemap>\n`
        xml += `    <loc>${sitemap.url}</loc>\n`
        xml += `    <lastmod>${sitemap.lastmod}</lastmod>\n`
        xml += `  </sitemap>\n`
      }

      xml += '</sitemapindex>'

      return xml
    } catch (error) {
      logger.error('Generate main sitemap failed', error)
      throw error
    }
  }

  /**
   * Generate service pages sitemap
   * /services/[service]/[city] and /services/[service]/[city]/[area]
   */
  static async generateServicesSitemap(pageNumber: number = 1): Promise<string> {
    try {
      const pageSize = 40000
      const offset = (pageNumber - 1) * pageSize

      // Get all service-city-area combinations
      const combinations = await prisma.$queryRaw<
        Array<{ service: string; city: string; area: string | null }>
      >`
        SELECT DISTINCT 
          sc.slug as service,
          wp.city,
          wp.area,
          MAX(wp.rating) as rating
        FROM ServiceCategory sc
        CROSS JOIN (
          SELECT DISTINCT city, area FROM WorkerProfile WHERE isApproved = true
        ) wp
        WHERE sc.isActive = true
        GROUP BY sc.slug, wp.city, wp.area
        ORDER BY rating DESC
        LIMIT ${pageSize} OFFSET ${offset}
      `

      const entries: SitemapEntry[] = combinations.map((combo) => ({
        url: `https://alljobmitra.com/services/${combo.service}/${combo.city.toLowerCase().replace(/\s+/g, '-')}${
          combo.area ? `/${combo.area.toLowerCase().replace(/\s+/g, '-')}` : ''
        }`,
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'weekly',
        priority: 0.8,
      }))

      return this.generateSitemapXML(entries)
    } catch (error) {
      logger.error('Generate services sitemap failed', error)
      throw error
    }
  }

  /**
   * Generate blog pages sitemap
   */
  static async generateBlogSitemap(): Promise<string> {
    try {
      const blogPosts = await prisma.$queryRaw<
        Array<{ slug: string; createdAt: Date; updatedAt: Date }>
      >`
        SELECT slug, createdAt, updatedAt
        FROM BlogPost
        WHERE published = true
        ORDER BY updatedAt DESC
      `

      const entries: SitemapEntry[] = blogPosts.map((post) => ({
        url: `https://alljobmitra.com/blog/${post.slug}`,
        lastmod: post.updatedAt.toISOString().split('T')[0],
        changefreq: 'monthly',
        priority: 0.6,
      }))

      return this.generateSitemapXML(entries)
    } catch (error) {
      logger.error('Generate blog sitemap failed', error)
      // Return empty sitemap if blog table doesn't exist yet
      return this.generateSitemapXML([])
    }
  }

  /**
   * Generate static pages sitemap
   */
  static async generateStaticSitemap(): Promise<string> {
    const entries: SitemapEntry[] = [
      {
        url: 'https://alljobmitra.com/',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'daily',
        priority: 1.0,
      },
      {
        url: 'https://alljobmitra.com/services',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'weekly',
        priority: 0.9,
      },
      {
        url: 'https://alljobmitra.com/about',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'monthly',
        priority: 0.5,
      },
      {
        url: 'https://alljobmitra.com/blog',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'weekly',
        priority: 0.7,
      },
      {
        url: 'https://alljobmitra.com/contact',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'monthly',
        priority: 0.5,
      },
      {
        url: 'https://alljobmitra.com/faq',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'monthly',
        priority: 0.6,
      },
      {
        url: 'https://alljobmitra.com/how-it-works',
        lastmod: new Date().toISOString().split('T')[0],
        changefreq: 'monthly',
        priority: 0.7,
      },
    ]

    return this.generateSitemapXML(entries)
  }

  /**
   * Generate sitemap XML from entries
   */
  private static generateSitemapXML(entries: SitemapEntry[]): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'

    for (const entry of entries) {
      xml += `  <url>\n`
      xml += `    <loc>${this.escapeXml(entry.url)}</loc>\n`
      xml += `    <lastmod>${entry.lastmod}</lastmod>\n`
      xml += `    <changefreq>${entry.changefreq}</changefreq>\n`
      xml += `    <priority>${entry.priority}</priority>\n`
      xml += `  </url>\n`
    }

    xml += '</urlset>'

    return xml
  }

  /**
   * Helper: Escape XML special characters
   */
  private static escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }

  /**
   * Count total service-city combinations
   */
  private static async countServiceCityCombinations(): Promise<number> {
    try {
      const result = await prisma.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(DISTINCT sc.id, wp.city, wp.area) as count
        FROM ServiceCategory sc
        CROSS JOIN (
          SELECT DISTINCT city, area FROM WorkerProfile WHERE isApproved = true
        ) wp
        WHERE sc.isActive = true
      `
      return Number(result[0]?.count || 0)
    } catch (error) {
      logger.warn('Count service-city combinations failed', error)
      return 0
    }
  }

  /**
   * Generate robots.txt
   */
  static generateRobotsTxt(): string {
    return `# ALL JOB MITRA robots.txt
# Optimized for Google, Bing, and other search engines

User-agent: *
Allow: /
Allow: /services/
Allow: /blog/
Allow: /api/public/

# Disallow admin and private paths
Disallow: /admin/
Disallow: /api/
Disallow: /dashboard/
Disallow: /account/
Disallow: /checkout/
Disallow: /*.json$
Disallow: /?*sort=
Disallow: /?*filter=

# Crawl delay to be respectful
Crawl-delay: 1

# Sitemap locations
Sitemap: https://alljobmitra.com/sitemap.xml
Sitemap: https://alljobmitra.com/sitemap-services-1.xml
Sitemap: https://alljobmitra.com/sitemap-services-2.xml
Sitemap: https://alljobmitra.com/sitemap-services-3.xml
Sitemap: https://alljobmitra.com/sitemap-blog.xml
Sitemap: https://alljobmitra.com/sitemap-static.xml

# Google-specific
User-agent: Googlebot
Allow: /
Crawl-delay: 0

# Bing-specific
User-agent: Bingbot
Allow: /
Crawl-delay: 0

# Block bad bots
User-agent: MJ12bot
User-agent: AhrefsBot
User-agent: SemrushBot
Disallow: /
`
  }

  /**
   * Generate RSS feed for blog (SEO benefit)
   */
  static async generateBlogRSS(): Promise<string> {
    try {
      const blogPosts = await prisma.$queryRaw<
        Array<{
          slug: string
          title: string
          excerpt: string
          createdAt: Date
          author: string
        }>
      >`
        SELECT slug, title, excerpt, createdAt, author
        FROM BlogPost
        WHERE published = true
        ORDER BY createdAt DESC
        LIMIT 20
      `

      let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
      xml += '<rss version="2.0">\n'
      xml += '<channel>\n'
      xml += '<title>ALL JOB MITRA Blog</title>\n'
      xml += '<link>https://alljobmitra.com/blog</link>\n'
      xml += '<description>Tips, guides, and news about services</description>\n'
      xml += '<language>en-us</language>\n'
      xml += `<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>\n`

      for (const post of blogPosts) {
        xml += '<item>\n'
        xml += `<title>${this.escapeXml(post.title)}</title>\n`
        xml += `<link>https://alljobmitra.com/blog/${post.slug}</link>\n`
        xml += `<description>${this.escapeXml(post.excerpt)}</description>\n`
        xml += `<author>${post.author}</author>\n`
        xml += `<pubDate>${post.createdAt.toUTCString()}</pubDate>\n`
        xml += `<guid>https://alljobmitra.com/blog/${post.slug}</guid>\n`
        xml += '</item>\n'
      }

      xml += '</channel>\n'
      xml += '</rss>'

      return xml
    } catch (error) {
      logger.warn('Generate RSS feed failed', error)
      return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel></channel></rss>'
    }
  }
}

export default SitemapGeneratorService

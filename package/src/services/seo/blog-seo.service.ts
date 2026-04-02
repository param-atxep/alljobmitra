import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * BLOG SEO SERVICE
 * Generates blog content for informational queries
 * Blog traffic drives 30-40% of total organic traffic for service websites
 */

interface BlogArticle {
  title: string
  slug: string
  description: string
  content: string
  keywords: string[]
  wordCount: number
  readingTime: number // in minutes
  sections: BlogSection[]
  internalLinks: string[]
  relatedPosts: string[]
}

interface BlogSection {
  heading: string
  content: string
  level: number // H1, H2, H3, etc.
}

interface BlogMetadata {
  title: string
  description: string
  keywords: string[]
  category: string
  tags: string[]
  author: string
  publishedDate: string
  updatedDate: string
  imageUrl: string
}

export class BlogSEOService {
  /**
   * Generate blog article for a service
   * Targets informational queries like "how to" and "guide to"
   */
  static generateBlogArticle(service: string, topic: string): BlogArticle {
    const serviceTitled = this.formatServiceName(service)
    const slug = this.slugify(`${serviceTitled} ${topic}`)

    const sections: BlogSection[] = [
      {
        heading: `Complete Guide to ${serviceTitled}`,
        content: this.generateIntroduction(service, topic),
        level: 1,
      },
      {
        heading: `What is ${serviceTitled}?`,
        content: this.generateWhatIsSection(service),
        level: 2,
      },
      {
        heading: `Step-by-Step ${serviceTitled} Process`,
        content: this.generateProcessSection(service),
        level: 2,
      },
      {
        heading: `Common ${serviceTitled} Problems and Solutions`,
        content: this.generateProblematicSolution(service),
        level: 2,
      },
      {
        heading: `How Much Does ${serviceTitled} Cost?`,
        content: this.generatePricingSection(service),
        level: 2,
      },
      {
        heading: `Finding a Trustworthy ${serviceTitled}`,
        content: this.generateTrustSection(service),
        level: 2,
      },
      {
        heading: `Maintenance Tips for ${serviceTitled}`,
        content: this.generateMaintenanceSection(service),
        level: 2,
      },
      {
        heading: `When to Call a Professional ${serviceTitled}`,
        content: this.generateWhenToCallSection(service),
        level: 2,
      },
      {
        heading: 'Frequently Asked Questions',
        content: this.generateFAQSection(service),
        level: 2,
      },
    ]

    const content = sections.map((s) => `${'#'.repeat(s.level)} ${s.heading}\n\n${s.content}`).join('\n\n')

    const keywords = this.generateBlogKeywords(service, topic)
    const wordCount = this.estimateWordCount(content)

    return {
      title: `Complete Guide to ${serviceTitled}: Everything You Need to Know`,
      slug,
      description: `Learn everything about ${service.toLowerCase()}. Our comprehensive guide covers costs, processes, common problems, and how to find trustworthy professionals.`,
      content,
      keywords,
      wordCount,
      readingTime: Math.ceil(wordCount / 200),
      sections,
      internalLinks: this.generateInternalLinks(service),
      relatedPosts: this.generateRelatedBlogPosts(service),
    }
  }

  /**
   * Generate blog article metadata for SEO
   */
  static generateBlogMetadata(service: string, topic: string): BlogMetadata {
    const serviceTitled = this.formatServiceName(service)

    return {
      title: `Complete Guide to ${serviceTitled}: Everything You Need to Know in 2024`,
      description: `Learn everything about ${service.toLowerCase()}. Our comprehensive guide covers costs, processes, common problems, and how to find trustworthy professionals. Read now!`,
      keywords: [
        `${service.toLowerCase()} guide`,
        `how to ${service.toLowerCase()}`,
        `${service.toLowerCase()} tips`,
        `best ${service.toLowerCase()} practices`,
        `${service.toLowerCase()} cost`,
      ],
      category: 'Guides',
      tags: [service.toLowerCase(), 'how-to', 'guide', 'tips', 'maintenance'],
      author: 'ALL JOB MITRA Team',
      publishedDate: new Date().toISOString(),
      updatedDate: new Date().toISOString(),
      imageUrl: `https://alljobmitra.com/blog/${this.slugify(serviceTitled)}-guide.jpg`,
    }
  }

  /**
   * Generate blog sitemap for search engine discovery
   */
  static generateBlogSitemap(allBlogPosts: string[]): string {
    const xmlEntries = allBlogPosts
      .map((post) => {
        const lastmod = new Date().toISOString().split('T')[0]
        return `
  <url>
    <loc>https://alljobmitra.com/blog/${post}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`
      })
      .join('')

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlEntries}
</urlset>`
  }

  /**
   * Generate category/topic pages
   */
  static generateBlogCategoryPage(category: string, postsInCategory: string[]): {
    title: string
    description: string
    content: string
  } {
    const categoryTitled = this.formatServiceName(category)

    return {
      title: `${categoryTitled} Articles - Guides, Tips & Solutions`,
      description: `Read our comprehensive ${category.toLowerCase()} guides and articles. Learn tips, best practices, and expert advice on ${category.toLowerCase()}.`,
      content: `
# ${categoryTitled} Guides and Articles

Explore our collection of ${category.toLowerCase()} guides, tips, and expert advice.

${postsInCategory.map((post) => `- [${post}](/blog/${this.slugify(post)})`).join('\n')}

Find the answer to your ${category.toLowerCase()} questions and learn best practices from our experts.
      `,
    }
  }

  /**
   * Generate tag pages
   * Each tag groups related articles
   */
  static generateTagPage(tag: string, postsWithTag: string[]): {
    title: string
    description: string
    posts: string[]
  } {
    return {
      title: `${tag.charAt(0).toUpperCase() + tag.slice(1)} - Articles & Guides`,
      description: `Read all articles tagged with "${tag}". Find guides, tips, and expert advice.`,
      posts: postsWithTag,
    }
  }

  /**
   * Generate blog index/homepage
   */
  static generateBlogIndexPage(recentPosts: string[], categories: string[]): {
    title: string
    description: string
    sections: Record<string, string[]>
  } {
    return {
      title: 'ALL JOB MITRA Blog - Service Guides, Tips & Expertise',
      description:
        'Read expert guides, tips, and advice on home services. Learn how to find professionals, understand pricing, and solve common problems.',
      sections: {
        'Latest Articles': recentPosts.slice(0, 6),
        'Popular Categories': categories,
        'Trending Topics': [
          'Emergency Services',
          'Cost Guides',
          'Maintenance Tips',
          'Finding Professionals',
        ],
      },
    }
  }

  /**
   * Generate RSS feed for blog
   */
  static generateBlogRSSFeed(
    recentPosts: Array<{ title: string; slug: string; description: string; date: Date }>
  ): string {
    const items = recentPosts
      .map(
        (post) => `
    <item>
      <title>${this.escapeXml(post.title)}</title>
      <link>https://alljobmitra.com/blog/${post.slug}</link>
      <description>${this.escapeXml(post.description)}</description>
      <pubDate>${post.date.toUTCString()}</pubDate>
      <guid>https://alljobmitra.com/blog/${post.slug}</guid>
    </item>`
      )
      .join('')

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>ALL JOB MITRA Blog</title>
    <link>https://alljobmitra.com/blog</link>
    <description>Service guides, tips, and expert advice</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    ${items}
  </channel>
</rss>`
  }

  /**
   * Generate related blog posts for internal linking
   */
  private static generateRelatedBlogPosts(service: string): string[] {
    const serviceLC = service.toLowerCase()

    return [
      `${serviceLC}-cost-guide`,
      `${serviceLC}-tips`,
      `${serviceLC}-problems-solutions`,
      `how-to-find-${serviceLC}`,
      `${serviceLC}-maintenance`,
    ]
  }

  /**
   * Generate internal links from blog to service pages
   */
  private static generateInternalLinks(service: string): string[] {
    return [
      `/services/${service.toLowerCase()}`,
      `/services/${service.toLowerCase()}/pune`,
      `/services/${service.toLowerCase()}/mumbai`,
      `/faq#${service.toLowerCase()}`,
    ]
  }

  /**
   * Generate keywords for blog content
   */
  private static generateBlogKeywords(service: string, topic: string): string[] {
    const serviceLC = service.toLowerCase()

    return [
      `${serviceLC} guide`,
      `how to ${serviceLC}`,
      `${serviceLC} tips`,
      topic.toLowerCase(),
      `${serviceLC} ${topic.toLowerCase()}`,
      `${serviceLC} tutorial`,
      `learn ${serviceLC}`,
      `${serviceLC} advice`,
    ]
  }

  // Content generation helpers

  private static generateIntroduction(service: string, topic: string): string {
    return `
If you're looking for information about ${service.toLowerCase()}, you've come to the right place. In this comprehensive guide, we'll cover everything you need to know about ${service.toLowerCase()}, from understanding the basics to finding a trustworthy professional.

Whether you need emergency ${service.toLowerCase()} services or routine maintenance, this guide will help you make informed decisions and avoid common pitfalls.
    `
  }

  private static generateWhatIsSection(service: string): string {
    return `
${service} is a professional service that involves [specific service details]. It's an essential service that many homeowners and businesses need at some point in their lives.

Understanding the basics of ${service.toLowerCase()} can help you communicate better with professionals and make informed decisions about your needs.
    `
  }

  private static generateProcessSection(service: string): string {
    return `
The ${service.toLowerCase()} process typically involves the following steps:

1. **Initial Assessment** - A professional evaluates your situation and identifies the scope of work needed
2. **Planning** - The professional creates a plan and discusses options with you
3. **Execution** - The work is performed according to the agreed plan
4. **Quality Check** - The professional ensures the work meets standards
5. **Final Review** - You verify that the work is complete and satisfactory

Each step is important for ensuring high-quality results.
    `
  }

  private static generateProblematicSolution(service: string): string {
    return `
Common problems with ${service.toLowerCase()} include:

- **Problem 1**: [Description of common problem] - Solution: [Solution approach]
- **Problem 2**: [Description of common problem] - Solution: [Solution approach]
- **Problem 3**: [Description of common problem] - Solution: [Solution approach]

Knowing these common problems can help you prevent them or address them quickly.
    `
  }

  private static generatePricingSection(service: string): string {
    return `
The cost of ${service.toLowerCase()} varies based on several factors:

- Service complexity (basic, standard, premium)
- Geographic location
- Urgency (same-day vs scheduled)
- Additional repairs or maintenance

On ALL JOB MITRA, you can get quotes from multiple professionals and compare pricing, ensuring you get the best value for your money.
    `
  }

  private static generateTrustSection(service: string): string {
    return `
When choosing a ${service.toLowerCase()}, look for:

- **Verified Professionals** - Check ratings and reviews
- **Experience** - Look for professionals with years of experience
- **Licensing** - Ensure they have proper qualifications
- **Insurance** - They should have professional liability coverage
- **Transparent Pricing** - No hidden charges
- **Warranty** - They should guarantee their work

ALL JOB MITRA verifies all professionals on our platform, so you can book with confidence.
    `
  }

  private static generateMaintenanceSection(service: string): string {
    return `
Regular maintenance is key to avoiding problems with ${service.toLowerCase()}:

- Perform regular inspections
- Follow manufacturer recommendations
- Address small issues before they become big problems
- Keep records of maintenance and repairs
- Schedule preventive maintenance during off-peak seasons

Proper maintenance can extend the lifespan of your [relevant systems/items] and save you money in the long run.
    `
  }

  private static generateWhenToCallSection(service: string): string {
    return `
You should call a professional ${service.toLowerCase()} if you experience:

- Unusual sounds or smells
- Visible damage or deterioration
- Performance issues or inefficiency
- Safety concerns
- Problems that have persisted for more than a few days

Don't wait until problems become emergencies. Contact a professional promptly for best results.
    `
  }

  private static generateFAQSection(service: string): string {
    return `
**Q: How often should I need ${service.toLowerCase()}?**
A: This depends on your specific situation and maintenance practices. Regular maintenance can reduce the need for emergency repairs.

**Q: Can I do ${service.toLowerCase()} myself?**
A: Some basic tasks might be DIY-friendly, but many require professional expertise for safety and quality reasons.

**Q: How long does ${service.toLowerCase()} typically take?**
A: It varies, but most services can be completed within a few hours. Complex jobs might take longer.

**Q: What should I expect to pay?**
A: Prices vary based on complexity and location. Get quotes from multiple professionals for comparison.

**Q: How do I find a reliable professional?**
A: Use ALL JOB MITRA to find verified professionals in your area with real customer reviews.
    `
  }

  // Utility helpers

  private static formatServiceName(service: string): string {
    return service.charAt(0).toUpperCase() + service.slice(1)
  }

  private static slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
  }

  private static estimateWordCount(content: string): number {
    return content.split(/\s+/).length
  }

  private static escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }
}

export default BlogSEOService

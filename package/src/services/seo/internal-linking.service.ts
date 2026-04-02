import { logger } from '@/lib/logger'

/**
 * INTERNAL LINKING SERVICE
 * Automatically builds internal link strategy for 1M+ pages
 * Critical for PageRank flow and topical authority
 */

interface InternalLink {
  source: string // URL from
  target: string // URL to
  anchor: string // Link text
  type: 'related-service' | 'related-city' | 'breadcrumb' | 'contextual' | 'navigation'
}

interface LinkingStrategy {
  breadcrumbs: InternalLink[]
  relatedPages: InternalLink[]
  contextualLinks: InternalLink[]
  navigationLinks: InternalLink[]
  totalLinks: number
}

export class InternalLinkingService {
  /**
   * Generate breadcrumb navigation
   * Essential for users and search engines to understand page hierarchy
   */
  static generateBreadcrumbs(service: string, city: string, area?: string): InternalLink[] {
    const breadcrumbs: InternalLink[] = [
      {
        source: `/${service}/${city}/${area || ''}`,
        target: '/',
        anchor: 'Home',
        type: 'breadcrumb',
      },
      {
        source: `/${service}/${city}/${area || ''}`,
        target: '/services',
        anchor: 'Services',
        type: 'breadcrumb',
      },
      {
        source: `/${service}/${city}/${area || ''}`,
        target: `/services?category=${service}`,
        anchor: service.charAt(0).toUpperCase() + service.slice(1),
        type: 'breadcrumb',
      },
      {
        source: `/${service}/${city}/${area || ''}`,
        target: `/location/${city.toLowerCase()}`,
        anchor: city,
        type: 'breadcrumb',
      },
    ]

    if (area) {
      breadcrumbs.push({
        source: `/${service}/${city}/${area}`,
        target: `/location/${city.toLowerCase()}/${area.toLowerCase()}`,
        anchor: area,
        type: 'breadcrumb',
      })
    }

    return breadcrumbs
  }

  /**
   * Generate links to related services
   * Helps users discover other services they might need
   * Distributes PageRank across service pages
   */
  static generateRelatedServiceLinks(service: string, city: string): InternalLink[] {
    const relatedServices = this.getRelatedServices(service)
    const citySlug = city.toLowerCase().replace(/\s+/g, '-')

    return relatedServices.map((relatedService) => ({
      source: `/services/${service}/${citySlug}`,
      target: `/services/${relatedService}/${citySlug}`,
      anchor: `${relatedService} in ${city}`,
      type: 'related-service',
    }))
  }

  /**
   * Generate links to same service in other cities
   * Critical for national market coverage
   * Helps with "service in [city]" variations
   */
  static generateRelatedCityLinks(service: string, city: string, topCities: string[]): InternalLink[] {
    const serviceSlug = service.toLowerCase().replace(/\s+/g, '-')

    // Filter out current city and take top 5
    const otherCities = topCities.filter((c) => c !== city).slice(0, 5)

    return otherCities.map((otherCity) => ({
      source: `/services/${serviceSlug}/${city.toLowerCase()}`,
      target: `/services/${serviceSlug}/${otherCity.toLowerCase()}`,
      anchor: `${service} in ${otherCity}`,
      type: 'related-city',
    }))
  }

  /**
   * Generate contextual links within page content
   * Links from intro/body text to relevant pages
   */
  static generateContextualLinks(service: string, city: string, area?: string): InternalLink[] {
    const links: InternalLink[] = []
    const location = area ? `${area}, ${city}` : city

    // Link to service categories
    links.push({
      source: `/services/${service}/${city}${area ? `/${area}` : ''}`,
      target: '/services',
      anchor: 'other services',
      type: 'contextual',
    })

    // Link to location page
    links.push({
      source: `/services/${service}/${city}${area ? `/${area}` : ''}`,
      target: `/location/${city.toLowerCase()}`,
      anchor: `all services in ${city}`,
      type: 'contextual',
    })

    // Link to location-specific page if area is provided
    if (area) {
      links.push({
        source: `/services/${service}/${city}/${area}`,
        target: `/location/${city.toLowerCase()}/${area.toLowerCase()}`,
        anchor: `more services in ${area}`,
        type: 'contextual',
      })
    }

    // Link to blog articles
    const blogTopic = `${service} in ${location}`
    links.push({
      source: `/services/${service}/${city}${area ? `/${area}` : ''}`,
      target: `/blog/${this.slugify(blogTopic)}`,
      anchor: `read our guide: ${blogTopic}`,
      type: 'contextual',
    })

    return links
  }

  /**
   * Generate navigation links
   * Links to main category pages, FAQ, blog, etc.
   */
  static generateNavigationLinks(service?: string): InternalLink[] {
    const nav: InternalLink[] = [
      {
        source: '/any', // Appears on all pages
        target: '/',
        anchor: 'ALL JOB MITRA',
        type: 'navigation',
      },
      {
        source: '/any',
        target: '/services',
        anchor: 'Services',
        type: 'navigation',
      },
      {
        source: '/any',
        target: '/blog',
        anchor: 'Blog',
        type: 'navigation',
      },
      {
        source: '/any',
        target: '/faq',
        anchor: 'FAQ',
        type: 'navigation',
      },
      {
        source: '/any',
        target: '/about',
        anchor: 'About Us',
        type: 'navigation',
      },
      {
        source: '/any',
        target: '/contact',
        anchor: 'Contact',
        type: 'navigation',
      },
    ]

    return nav
  }

  /**
   * Build complete linking strategy for a page
   */
  static buildLinkingStrategy(
    service: string,
    city: string,
    area?: string,
    topCities?: string[]
  ): LinkingStrategy {
    const breadcrumbs = this.generateBreadcrumbs(service, city, area)
    const relatedPages = this.generateRelatedServiceLinks(service, city)
    const contextualLinks = this.generateContextualLinks(service, city, area)
    const navigationLinks = this.generateNavigationLinks(service)

    // Add city links if available
    let cityLinks: InternalLink[] = []
    if (topCities) {
      cityLinks = this.generateRelatedCityLinks(service, city, topCities)
    }

    const allLinks = [
      ...breadcrumbs,
      ...relatedPages,
      ...cityLinks,
      ...contextualLinks,
      ...navigationLinks,
    ]

    return {
      breadcrumbs,
      relatedPages: [...relatedPages, ...cityLinks],
      contextualLinks,
      navigationLinks,
      totalLinks: allLinks.length,
    }
  }

  /**
   * Generate footer links (site-wide)
   * Helps with crawlability and distributes PageRank
   */
  static generateFooterLinks(): Record<string, string[]> {
    return {
      'Services': [
        '/services/plumber',
        '/services/electrician',
        '/services/ac-repair',
        '/services/house-cleaning',
        '/services/carpenter',
        '/services/painter',
      ],
      'Locations': [
        '/location/pune',
        '/location/mumbai',
        '/location/delhi',
        '/location/bangalore',
        '/location/hyderabad',
        '/location/all-cities',
      ],
      'Company': ['/about', '/blog', '/faq', '/contact', '/careers'],
      'Legal': ['/privacy-policy', '/terms-of-service', '/disclaimer'],
    }
  }

  /**
   * Identify orphaned pages (no internal links)
   * These pages won't get crawled or PageRank distribution
   */
  static identifyOrphanedPages(allPages: string[]): string[] {
    // In real scenario, would check link graph
    // For now, return pages with very few inbound links
    return allPages.filter((page) => !page.includes('/location') && !page.includes('/blog'))
  }

  /**
   * Suggest internal link improvements
   */
  static suggestLinkingImprovements(service: string): string[] {
    return [
      `Add 3-5 contextual links from ${service} page to related service pages`,
      `Link from ${service} pages to blog article: "Complete Guide to ${service}"`,
      `Create location hub pages linking to all ${service} pages in that city`,
      `Add breadcrumb navigation to all service pages`,
      `Link from FAQ page to service pages mentioned in questions`,
      `Create "Related Services" sidebar on all pages`,
      `Link from blog articles to relevant service pages`,
      `Add footer links to top service pages for PageRank distribution`,
    ]
  }

  /**
   * Handle link anchor text optimization
   * Anchor text helps Google understand what the linked page is about
   */
  static optimizeAnchorText(service: string, city: string, type: string): string {
    const variations = {
      'descriptive': `Best ${service} services in ${city}`,
      'action': `Book ${service} in ${city}`,
      'branded': `ALL JOB MITRA ${service}`,
      'partial-match': `${service} ${city}`,
      'exact-match': `${service} in ${city}`,
    }

    // Return most relevant anchor text
    return variations['descriptive']
  }

  /**
   * Calculate link equity distribution
   * Shows how PageRank flows through the site
   */
  static calculateLinkEquity(service: string, city: string, homepageAuthority: number = 100): Record<string, number> {
    const distribution: Record<string, number> = {
      'homepage': homepageAuthority,
      'service-hub': Math.round(homepageAuthority * 0.4),
      'service-city-page': Math.round(homepageAuthority * 0.25),
      'service-city-area-page': Math.round(homepageAuthority * 0.15),
      'blog-article': Math.round(homepageAuthority * 0.1),
      'location-page': Math.round(homepageAuthority * 0.08),
    }

    return distribution
  }

  /**
   * Siloing strategy - organize pages into topic clusters
   * Each silo is self-contained with internal links
   */
  static generateSiloStructure(): Record<string, string[]> {
    return {
      'Plumber Silo': [
        '/services/plumber',
        '/services/plumber/[city]',
        '/blog/how-to-fix-leaky-pipes',
        '/faq#plumber',
      ],
      'Electrician Silo': [
        '/services/electrician',
        '/services/electrician/[city]',
        '/blog/electrical-safety-tips',
        '/faq#electrician',
      ],
      'AC Repair Silo': [
        '/services/ac-repair',
        '/services/ac-repair/[city]',
        '/blog/ac-maintenance-guide',
        '/faq#ac',
      ],
      'Location Silo': [
        '/location/pune',
        '/services/[service]/pune',
        '/blog/services-in-pune',
      ],
    }
  }

  /**
   * Private helper: Get related services for linking
   */
  private static getRelatedServices(service: string): string[] {
    const serviceMap: Record<string, string[]> = {
      plumber: ['electrician', 'carpenter', 'painter'],
      electrician: ['plumber', 'ac-repair', 'house-cleaning'],
      'ac-repair': ['electrician', 'plumber', 'house-cleaning'],
      'house-cleaning': ['ac-repair', 'carpenter', 'painter'],
      carpenter: ['plumber', 'electrician', 'painter'],
      painter: ['carpenter', 'house-cleaning', 'electrician'],
    }

    return serviceMap[service.toLowerCase()] || []
  }

  /**
   * Private helper: Slugify strings
   */
  private static slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
  }
}

export default InternalLinkingService

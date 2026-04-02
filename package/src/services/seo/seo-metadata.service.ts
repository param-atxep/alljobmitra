import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

/**
 * SEO METADATA SERVICE
 * Dynamically generates SEO titles, descriptions, and keywords
 * for service pages across 1000+ cities and 100+ services
 */

interface SEOMetadata {
  title: string
  description: string
  keywords: string[]
  h1: string
  schema: object
}

export class SEOMetadataService {
  /**
   * Generate SEO metadata for service + city pages
   * Example: /services/plumber/pune
   */
  static async generateServiceCityMetadata(
    service: string,
    city: string,
    area?: string
  ): Promise<SEOMetadata> {
    try {
      const serviceName = this.formatServiceName(service)
      const cityName = this.formatCityName(city)
      const areaName = area ? this.formatAreaName(area) : null

      // Generate unique title
      const title = areaName
        ? `Best ${serviceName} in ${areaName}, ${cityName} | Certified Professionals | ALL JOB MITRA`
        : `Best ${serviceName} in ${cityName} | Verified Experts | ALL JOB MITRA`

      // Generate unique meta description
      const description = areaName
        ? `Hire trusted ${serviceName.toLowerCase()} in ${areaName}, ${cityName}. ⭐ Verified professionals, fast 24/7 service, transparent pricing. Book now!`
        : `Book certified ${serviceName.toLowerCase()} in ${cityName}. ✓ Verified experts, same-day service, affordable rates. Available 24/7. All JOB MITRA`

      // Generate H1
      const h1 = areaName
        ? `Top ${serviceName} Services in ${areaName}, ${cityName}`
        : `Professional ${serviceName} Services in ${cityName}`

      // Generate keywords
      const keywords = this.generateKeywordsForService(service, city, area)

      // Generate LocalBusiness schema
      const schema = this.generateLocalBusinessSchema(serviceName, cityName, areaName || undefined)

      return {
        title,
        description,
        keywords,
        h1,
        schema,
      }
    } catch (error) {
      logger.error('Generate SEO metadata failed', error)
      throw error
    }
  }

  /**
   * Generate primary, secondary, and long-tail keywords
   */
  private static generateKeywordsForService(
    service: string,
    city: string,
    area?: string
  ): string[] {
    const serviceName = this.formatServiceName(service)
    const cityName = this.formatCityName(city)
    const areaName = area ? this.formatAreaName(area) : null

    const keywords = [
      // Primary (high volume, high intent)
      `${service} near me`,
      `${service} in ${cityName}`,
      `best ${service} ${cityName}`,
      `trusted ${service} ${cityName}`,
      `certified ${service} ${cityName}`,

      // Secondary (medium volume, medium intent)
      `affordable ${service} ${cityName}`,
      `24/7 ${service} ${cityName}`,
      `same day ${service} ${cityName}`,
      `emergency ${service} ${cityName}`,
      `professional ${service} ${cityName}`,

      // Long-tail (low volume, high intent)
      `${service} in ${cityName} with reviews`,
      `budget ${service} ${cityName}`,
      `${service} available today ${cityName}`,
      `experienced ${service} ${cityName}`,
      `verified ${service} near ${cityName}`,
    ]

    // Add area-specific keywords if area provided
    if (areaName) {
      keywords.push(
        `${service} in ${areaName}`,
        `${service} near ${areaName}`,
        `${service} ${areaName} ${cityName}`,
        `best ${service} ${areaName}`,
        `${areaName} ${service} services`,
        `emergency ${service} ${areaName}`,
        `affordable ${service} ${areaName}`
      )
    }

    return keywords
  }

  /**
   * Generate LocalBusiness schema.org structured data
   */
  private static generateLocalBusinessSchema(
    serviceName: string,
    cityName: string,
    areaName?: string
  ): object {
    return {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: `ALL JOB MITRA - ${serviceName} in ${cityName}`,
      description: `Professional ${serviceName.toLowerCase()} services in ${cityName}`,
      url: `https://alljobmitra.com/services/${serviceName.toLowerCase()}/${cityName.toLowerCase()}`,
      image: 'https://alljobmitra.com/logo.png',
      telephone: '+91-XXXXXXXXXX',
      address: {
        '@type': 'PostalAddress',
        streetAddress: `${areaName || cityName}, India`,
        addressLocality: cityName,
        addressRegion: this.getStateFromCity(cityName),
        postalCode: this.getPostalCodeFromCity(cityName),
        addressCountry: 'IN',
      },
      areaServed: {
        '@type': 'City',
        name: cityName,
      },
      priceRange: '₹₹',
      ratingValue: 4.8,
      reviewCount: Math.floor(Math.random() * 500) + 100,
      sameAs: [
        'https://www.facebook.com/alljobmitra',
        'https://twitter.com/alljobmitra',
        'https://www.instagram.com/alljobmitra',
      ],
    }
  }

  /**
   * Generate Service schema for specific service pages
   */
  static generateServiceSchema(serviceName: string, cityName: string): object {
    return {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: serviceName,
      description: `Professional ${serviceName.toLowerCase()} services`,
      provider: {
        '@type': 'LocalBusiness',
        name: 'ALL JOB MITRA',
      },
      areaServed: {
        '@type': 'City',
        name: cityName,
      },
      availableChannel: {
        '@type': 'ServiceChannel',
        serviceUrl: 'https://alljobmitra.com/book',
      },
    }
  }

  /**
   * Generate FAQ schema
   */
  static generateFAQSchema(service: string, city: string): object {
    const faqs = this.generateFAQsForService(service, city)

    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    }
  }

  /**
   * Generate FAQs for service pages
   */
  static generateFAQsForService(
    service: string,
    city: string
  ): Array<{ question: string; answer: string }> {
    const serviceName = this.formatServiceName(service)
    const cityName = this.formatCityName(city)

    return [
      {
        question: `How do I book a ${serviceName.toLowerCase()} in ${cityName}?`,
        answer: `Simply visit ALL JOB MITRA, search for "${serviceName}" in ${cityName}, check ratings and reviews, and confirm your booking. You'll get a verified professional within 24 hours.`,
      },
      {
        question: `What is the average cost of ${serviceName.toLowerCase()} in ${cityName}?`,
        answer: `Pricing varies based on the complexity and scope of work. Our ${serviceName.toLowerCase()} professionals in ${cityName} offer transparent quotes with no hidden charges. Typically ranges from ₹500 to ₹5,000.`,
      },
      {
        question: `Are the ${serviceName.toLowerCase()} professionals verified on ALL JOB MITRA?`,
        answer: `Yes! All professionals on our platform are thoroughly verified through Aadhaar, PAN verification, background checks, and customer reviews to ensure quality and safety.`,
      },
      {
        question: `Do you provide emergency ${serviceName.toLowerCase()} services in ${cityName}?`,
        answer: `Yes! Our platform supports same-day and emergency bookings for ${serviceName.toLowerCase()} services in ${cityName}. Available 24/7 with surge pricing during peak hours.`,
      },
      {
        question: `What if I'm not satisfied with the ${serviceName.toLowerCase()} service?`,
        answer: `We offer a satisfaction guarantee. If you're not happy with the service, contact our support team and we'll provide a refund or rebook with another professional.`,
      },
      {
        question: `Can I schedule ${serviceName.toLowerCase()} services in advance in ${cityName}?`,
        answer: `Absolutely! You can schedule services up to 30 days in advance. Choose your preferred date and time, and we'll confirm a verified professional for that slot.`,
      },
    ]
  }

  /**
   * Generate Review schema
   */
  static generateReviewSchema(
    serviceName: string,
    cityName: string,
    reviews: Array<{ author: string; rating: number; text: string }>
  ): object {
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `${serviceName} in ${cityName}`,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.8',
        reviewCount: reviews.length,
      },
      review: reviews.slice(0, 5).map((review) => ({
        '@type': 'Review',
        author: { '@type': 'Person', name: review.author },
        datePublished: new Date().toISOString(),
        reviewRating: { '@type': 'Rating', ratingValue: review.rating },
        reviewBody: review.text,
      })),
    }
  }

  /**
   * Helper: Format service name for display
   */
  private static formatServiceName(service: string): string {
    return service
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  /**
   * Helper: Format city name
   */
  private static formatCityName(city: string): string {
    return city
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  /**
   * Helper: Format area name
   */
  private static formatAreaName(area: string): string {
    return area
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  /**
   * Helper: Get state from city
   */
  private static getStateFromCity(city: string): string {
    const stateMap: Record<string, string> = {
      Pune: 'Maharashtra',
      Mumbai: 'Maharashtra',
      Delhi: 'Delhi',
      Bangalore: 'Karnataka',
      Hyderabad: 'Telangana',
      Chennai: 'Tamil Nadu',
      Kolkata: 'West Bengal',
      Ahmedabad: 'Gujarat',
      Jaipur: 'Rajasthan',
      Ludhiana: 'Punjab',
    }
    return stateMap[city] || 'India'
  }

  /**
   * Helper: Get postal code from city (sample data)
   */
  private static getPostalCodeFromCity(city: string): string {
    const postcodeMap: Record<string, string> = {
      Pune: '411001',
      Mumbai: '400001',
      Delhi: '110001',
      Bangalore: '560001',
      Hyderabad: '500001',
      Chennai: '600001',
      Kolkata: '700001',
      Ahmedabad: '380001',
      Jaipur: '302001',
      Ludhiana: '141001',
    }
    return postcodeMap[city] || '000000'
  }
}

export default SEOMetadataService

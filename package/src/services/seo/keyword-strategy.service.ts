import { logger } from '@/lib/logger'

/**
 * KEYWORD STRATEGY SERVICE
 * Generates keyword research data for 1M+ pages
 * Targets high-intent commercial keywords for service bookings
 */

interface KeywordData {
  keyword: string
  searchVolume: number
  difficulty: number // 0-100 (lower = easier to rank)
  intent: 'commercial' | 'informational' | 'navigational' | 'transactional'
  competition: 'low' | 'medium' | 'high'
  cpc: number // Cost Per Click in INR
  priority: number // 1-10 (highest priority to target)
}

interface KeywordCluster {
  primary: KeywordData
  variations: KeywordData[]
  relatedTopics: string[]
}

export class KeywordStrategyService {
  /**
   * Generate targeted keywords for a service in a city
   * Focuses on high-intent commercial keywords (people ready to book)
   */
  static generateServiceKeywords(service: string, city: string): KeywordData[] {
    const serviceLC = service.toLowerCase()
    const cityLC = city.toLowerCase()

    const baseKeywords: KeywordData[] = [
      // High-intent "near me" keywords
      {
        keyword: `${serviceLC} near me`,
        searchVolume: 2200,
        difficulty: 45,
        intent: 'transactional',
        competition: 'high',
        cpc: 85,
        priority: 10,
      },
      {
        keyword: `best ${serviceLC} near me`,
        searchVolume: 1100,
        difficulty: 42,
        intent: 'transactional',
        competition: 'high',
        cpc: 92,
        priority: 10,
      },
      {
        keyword: `${serviceLC} in ${city}`,
        searchVolume: 1800,
        difficulty: 48,
        intent: 'transactional',
        competition: 'high',
        cpc: 78,
        priority: 9,
      },
      {
        keyword: `trusted ${serviceLC} ${city}`,
        searchVolume: 650,
        difficulty: 35,
        intent: 'commercial',
        competition: 'medium',
        cpc: 88,
        priority: 8,
      },
      {
        keyword: `emergency ${serviceLC} near me`,
        searchVolume: 920,
        difficulty: 40,
        intent: 'transactional',
        competition: 'high',
        cpc: 105,
        priority: 9,
      },
      {
        keyword: `affordable ${serviceLC}`,
        searchVolume: 790,
        difficulty: 38,
        intent: 'commercial',
        competition: 'medium',
        cpc: 75,
        priority: 7,
      },
      {
        keyword: `${serviceLC} services in ${city}`,
        searchVolume: 1100,
        difficulty: 46,
        intent: 'transactional',
        competition: 'high',
        cpc: 82,
        priority: 8,
      },
      {
        keyword: `reliable ${serviceLC}`,
        searchVolume: 580,
        difficulty: 32,
        intent: 'commercial',
        competition: 'medium',
        cpc: 81,
        priority: 7,
      },
      {
        keyword: `book ${serviceLC} online`,
        searchVolume: 450,
        difficulty: 52,
        intent: 'transactional',
        competition: 'high',
        cpc: 95,
        priority: 8,
      },
      {
        keyword: `24/7 ${serviceLC}`,
        searchVolume: 380,
        difficulty: 44,
        intent: 'transactional',
        competition: 'medium',
        cpc: 92,
        priority: 7,
      },
    ]

    return baseKeywords
  }

  /**
   * Generate area-specific keywords (hyper-local targeting)
   */
  static generateAreaKeywords(service: string, city: string, area: string): KeywordData[] {
    const serviceLC = service.toLowerCase()
    const areaLC = area.toLowerCase()

    return [
      {
        keyword: `${serviceLC} in ${area}`,
        searchVolume: 420,
        difficulty: 32,
        intent: 'transactional',
        competition: 'medium',
        cpc: 82,
        priority: 9,
      },
      {
        keyword: `${serviceLC} near ${area}`,
        searchVolume: 380,
        difficulty: 28,
        intent: 'transactional',
        competition: 'low',
        cpc: 78,
        priority: 9,
      },
      {
        keyword: `best ${serviceLC} ${area}`,
        searchVolume: 290,
        difficulty: 30,
        intent: 'transactional',
        competition: 'low',
        cpc: 85,
        priority: 8,
      },
      {
        keyword: `${area} ${serviceLC} services`,
        searchVolume: 250,
        difficulty: 27,
        intent: 'commercial',
        competition: 'low',
        cpc: 80,
        priority: 8,
      },
      {
        keyword: `trusted ${serviceLC} ${area}`,
        searchVolume: 180,
        difficulty: 24,
        intent: 'commercial',
        competition: 'low',
        cpc: 86,
        priority: 7,
      },
    ]
  }

  /**
   * Generate keyword clusters (primary + variations)
   * Helps with topical authority and semantic SEO
   */
  static generateKeywordCluster(service: string, city: string): KeywordCluster {
    const keywords = this.generateServiceKeywords(service, city)

    return {
      primary: keywords[0], // "service near me" is most important
      variations: keywords.slice(1, 6),
      relatedTopics: [
        `How to ${service.toLowerCase()}`,
        `Cost of ${service.toLowerCase()} in ${city}`,
        `Best ${service.toLowerCase()} practices`,
        `${service} problems and solutions`,
        `${service} maintenance tips`,
      ],
    }
  }

  /**
   * Priority ranking for keyword targeting
   * Helps focus SEO efforts on highest-ROI keywords
   */
  static rankKeywordsByPriority(keywords: KeywordData[]): KeywordData[] {
    return keywords.sort((a, b) => {
      // Priority score: High intent + low difficulty + high volume = target first
      const scoreA = a.priority * (a.searchVolume / 1000) * (100 - a.difficulty)
      const scoreB = b.priority * (b.searchVolume / 1000) * (100 - b.difficulty)
      return scoreB - scoreA
    })
  }

  /**
   * Generate questions for FAQ schema
   * Targets "how" and "what" questions related to the service
   */
  static generateFAQQuestions(service: string): Array<{ question: string; category: string }> {
    const serviceLC = service.toLowerCase()

    return [
      {
        question: `How do I find a reliable ${serviceLC} near me?`,
        category: 'Finding Service',
      },
      {
        question: `What should I look for in a ${serviceLC}?`,
        category: 'Service Quality',
      },
      {
        question: `How much does ${serviceLC} cost in India?`,
        category: 'Pricing',
      },
      {
        question: `Is it safe to book ${serviceLC} online?`,
        category: 'Safety',
      },
      {
        question: `How quickly can a ${serviceLC} arrive?`,
        category: 'Speed',
      },
      {
        question: `What's the difference between basic and premium ${serviceLC}?`,
        category: 'Types of Service',
      },
      {
        question: `Do I need to schedule ${serviceLC} in advance?`,
        category: 'Booking',
      },
      {
        question: `What guarantees do ${service}s offer?`,
        category: 'Guarantees',
      },
    ]
  }

  /**
   * Generate blog content ideas for informational queries
   * These rank for "how to" and educational searches
   */
  static generateBlogTopics(service: string): string[] {
    const serviceLC = service.toLowerCase()
    const serviceTitled = service.charAt(0).toUpperCase() + service.slice(1)

    return [
      `Complete Guide to ${serviceTitled} in India`,
      `How to ${serviceTitled}: Step-by-Step Tutorial`,
      `Common ${serviceTitled} Problems and Solutions`,
      `${serviceTitled} Cost: What You Should Pay in 2024`,
      `Best Practices for ${serviceTitled} Maintenance`,
      `How to Find a Trustworthy ${serviceTitled}`,
      `DIY ${serviceTitled} vs Professional ${serviceTitled}`,
      `${serviceTitled} Safety Tips and Precautions`,
      `When to Call a Professional ${serviceTitled}`,
      `Emergency ${serviceTitled}: What to Do`,
      `Understanding ${serviceTitled} Pricing Models`,
      `Top ${serviceTitled} Mistakes to Avoid`,
      `${serviceTitled} Tools and Equipment Guide`,
      `${serviceTitled} Licensing and Certification`,
      `How Long Does ${serviceTitled} Take?`,
    ]
  }

  /**
   * Generate long-tail keywords (less competitive, high intent)
   * These are often easier to rank for than short keywords
   */
  static generateLongTailKeywords(service: string, city: string, specificNeed?: string): string[] {
    const serviceLC = service.toLowerCase()

    const phrases = [
      `${serviceLC} that ${specificNeed || 'accepts same-day bookings'}`,
      `${serviceLC} without hidden charges in ${city}`,
      `transparent pricing ${serviceLC} ${city}`,
      `verified ${serviceLC} with insurance in ${city}`,
      `emergency ${serviceLC} available 24/7 in ${city}`,
      `affordable ${serviceLC} with warranty in ${city}`,
      `${serviceLC} available on weekends in ${city}`,
      `${serviceLC} with free consultation in ${city}`,
      `cashback on ${serviceLC} bookings`,
      `${serviceLC} subscription plans in ${city}`,
    ]

    return phrases
  }

  /**
   * Topic-based keyword grouping for content strategy
   */
  static groupKeywordsByTopic(
    service: string,
    city: string
  ): Record<string, KeywordData[]> {
    const allKeywords = [
      ...this.generateServiceKeywords(service, city),
      ...this.generateLongTailKeywords(service, city).map((kw) => ({
        keyword: kw,
        searchVolume: 150,
        difficulty: 25,
        intent: 'commercial' as const,
        competition: 'low' as const,
        cpc: 75,
        priority: 6,
      })),
    ]

    const grouped: Record<string, KeywordData[]> = {
      'Near Me Searches': [],
      'Service Specific': [],
      'Pricing': [],
      'Booking': [],
      'Quality': [],
    }

    for (const keyword of allKeywords) {
      if (keyword.keyword.includes('near') || keyword.keyword.includes('nearby')) {
        grouped['Near Me Searches'].push(keyword)
      } else if (keyword.keyword.includes('cost') || keyword.keyword.includes('price')) {
        grouped['Pricing'].push(keyword)
      } else if (keyword.keyword.includes('book') || keyword.keyword.includes('online')) {
        grouped['Booking'].push(keyword)
      } else if (keyword.keyword.includes('best') || keyword.keyword.includes('trusted')) {
        grouped['Quality'].push(keyword)
      } else {
        grouped['Service Specific'].push(keyword)
      }
    }

    return grouped
  }

  /**
   * Competitive keywords analysis
   * Identify keywords where competitors rank that we should target
   */
  static getCompetitiveKeywordOpportunities(service: string): string[] {
    return [
      `${service} faster than competitors`,
      `${service} with 5-star rating`,
      `verified ${service} professionals`,
      `${service} with guarantee`,
      `${service} available 24/7`,
      `most trusted ${service} in india`,
      `${service} with transparent pricing`,
      `${service} app booking`,
    ]
  }

  /**
   * Generate intent-based keywords for conversion optimization
   */
  static getHighIntentKeywords(service: string, city: string): KeywordData[] {
    const allKeywords = this.generateServiceKeywords(service, city)
    // Filter for transactional intent (most likely to convert)
    return allKeywords.filter((kw) => kw.intent === 'transactional')
  }

  /**
   * Seasonal keyword opportunities
   */
  static getSeasonalKeywords(service: string): Record<string, string[]> {
    return {
      summer: [`AC ${service}`, `cooling ${service}`, `ac repair`, `ac maintenance`],
      winter: [`heating ${service}`, `furnace repair`, `winter maintenance`],
      monsoon: [`leak repair`, `waterproofing`, `plumbing repair`],
      general: [`${service} near me`, `book ${service}`, `${service} service`],
    }
  }
}

export default KeywordStrategyService

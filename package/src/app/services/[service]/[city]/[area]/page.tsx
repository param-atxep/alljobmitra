import { Metadata } from 'next'
import { prisma } from '@/lib/db'
import { SEOMetadataService } from '@/services/seo/seo-metadata.service'
import { ContentGenerationService } from '@/services/seo/content-generation.service'
import { logger } from '@/lib/logger'

/**
 * DYNAMIC SERVICE PAGE ROUTE
 * Handles: /services/[service]/[city] and /services/[service]/[city]/[area]
 * Server-side rendered for SEO
 * Generates unique content for 1M+ pages
 */

interface PageParams {
  service: string
  city: string
  area?: string
}

/**
 * Generate metadata for service pages (critical for SEO)
 */
export async function generateMetadata({
  params,
}: {
  params: PageParams
}): Promise<Metadata> {
  try {
    const { service, city, area } = params

    // Generate SEO metadata
    const seoData = await SEOMetadataService.generateServiceCityMetadata(service, city, area)

    return {
      title: seoData.title,
      description: seoData.description,
      keywords: seoData.keywords.join(', '),

      // Open Graph for social sharing
      openGraph: {
        title: seoData.title,
        description: seoData.description,
        url: `https://alljobmitra.com/services/${service}/${city}${area ? `/${area}` : ''}`,
        image: 'https://alljobmitra.com/og-image.jpg',
        type: 'website',
      },

      // Twitter Card
      twitter: {
        card: 'summary_large_image',
        title: seoData.title,
        description: seoData.description,
        images: ['https://alljobmitra.com/og-image.jpg'],
      },

      // Canonical URL (CRITICAL for avoiding duplicate content)
      alternates: {
        canonical: `https://alljobmitra.com/services/${service}/${city}${area ? `/${area}` : ''}`,
      },

      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-snippet': -1,
          'max-image-preview': 'large',
          'max-video-preview': -1,
        },
      },
    }
  } catch (error) {
    logger.error('Generate metadata failed', error)
    return {
      title: 'Service in City | ALL JOB MITRA',
      description: 'Book verified professionals for your service needs.',
    }
  }
}

/**
 * Generate static paths for popular service + city combinations
 * This enables ISR (Incremental Static Regeneration)
 */
export async function generateStaticParams() {
  try {
    // Get top 100 service + city combinations from database
    const topCombinations = await prisma.$queryRaw<
      Array<{ service: string; city: string; area: string | null }>
    >`
      SELECT DISTINCT 
        c.slug as service,
        w.city,
        w.area
      FROM ServiceCategory c
      CROSS JOIN WorkerProfile w
      WHERE c.isActive = true
      ORDER BY w.ratings DESC
      LIMIT 500
    `

    return topCombinations.map((combo) => ({
      service: combo.service,
      city: combo.city.toLowerCase().replace(/\s+/g, '-'),
      area: combo.area ? combo.area.toLowerCase().replace(/\s+/g, '-') : undefined,
    }))
  } catch (error) {
    logger.warn('Generate static params failed', error)
    // Return empty array - will generate pages on-demand
    return []
  }
}

/**
 * Service Page Component
 */
export default async function ServicePage({ params }: { params: PageParams }) {
  const { service, city, area } = params

  try {
    // Get page metadata
    const seoData = await SEOMetadataService.generateServiceCityMetadata(service, city, area)

    // Generate content
    const content = ContentGenerationService.generatePageContent(service, city, area)

    // Get nearby workers
    const workers = await getNearbyWorkers(service, city, area)

    // Generate schema markup
    const localBusinessSchema = seoData.schema
    const faqSchema = SEOMetadataService.generateFAQSchema(service, city)
    const serviceSchema = SEOMetadataService.generateServiceSchema(
      seoData.title.split('|')[0].trim(),
      city
    )

    return (
      <div className="service-page">
        {/* JSON-LD Schema Markup - CRITICAL for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessSchema),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqSchema),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(serviceSchema),
          }}
        />

        {/* Breadcrumb Navigation (SEO + UX) */}
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <a href="/services">Services</a>
          <a href={`/services/${service}`}>{service}</a>
          <a href={`/services/${service}/${city}`}>{city}</a>
          {area && <span>{area}</span>}
        </nav>

        {/* Main Content */}
        <header className="page-header">
          <h1>{content.h1}</h1>
        </header>

        {/* Introduction Section */}
        <section className="introduction">
          <div dangerouslySetInnerHTML={{ __html: content.introduction }} />
        </section>

        {/* Why Choose Us */}
        <section className="why-choose-us">
          <div dangerouslySetInnerHTML={{ __html: content.whyChooseUs }} />
        </section>

        {/* Services Offered */}
        <section className="services-offered">
          <div dangerouslySetInnerHTML={{ __html: content.services }} />
        </section>

        {/* Nearby Workers Card */}
        <section className="nearby-workers">
          <h2>Trusted Professionals in {city}</h2>
          <p>{workers.length}+ verified workers available in {city}</p>
          <WorkersList workers={workers} />
        </section>

        {/* Pricing Section */}
        <section className="pricing">
          <div dangerouslySetInnerHTML={{ __html: content.pricing }} />
        </section>

        {/* FAQs */}
        <section className="faqs">
          <div dangerouslySetInnerHTML={{ __html: content.faqs }} />
        </section>

        {/* Testimonials */}
        <section className="testimonials">
          <div dangerouslySetInnerHTML={{ __html: content.testimonials }} />
        </section>

        {/* CTA Section */}
        <section className="cta">
          <div dangerouslySetInnerHTML={{ __html: content.cta }} />
        </section>

        {/* Related Services Links (Internal Linking) */}
        <section className="related-services">
          <h2>Related Services in {city}</h2>
          <RelatedServicesLinks service={service} city={city} area={area} />
        </section>

        {/* City Guide Links (Internal Linking) */}
        <section className="related-cities">
          <h2>Services in Other Cities</h2>
          <RelatedCitiesLinks service={service} />
        </section>
      </div>
    )
  } catch (error) {
    logger.error('Service page render failed', error)
    return <ErrorPage />
  }
}

/**
 * Get nearby workers for service + city
 */
async function getNearbyWorkers(service: string, city: string, area?: string) {
  try {
    const workers = await prisma.workerProfile.findMany({
      where: {
        AND: [
          { skills: { contains: service } },
          { city: city.replace(/-/g, ' ') },
          area ? { area: area.replace(/-/g, ' ') } : {},
          { isApproved: true },
          { isBanned: false },
        ],
      },
      select: {
        id: true,
        skills: true,
        hourlyRate: true,
        rating: true,
        reviewCount: true,
        jobsCompleted: true,
        user: { select: { name: true, image: true } },
      },
      take: 10,
      orderBy: { rating: 'desc' },
    })

    return workers
  } catch (error) {
    logger.error('Get nearby workers failed', error)
    return []
  }
}

/**
 * Component: Display workers list
 */
function WorkersList({ workers }: { workers: any[] }) {
  return (
    <div className="workers-grid">
      {workers.map((worker) => (
        <div key={worker.id} className="worker-card">
          <img src={worker.user.image || '/default-avatar.jpg'} alt={worker.user.name} />
          <h3>{worker.user.name}</h3>
          <p className="rating">⭐ {worker.rating || 4.8}/5.0 ({worker.reviewCount} reviews)</p>
          <p className="jobs">✓ {worker.jobsCompleted} jobs completed</p>
          <p className="rate">₹{worker.hourlyRate}/hour</p>
          <button className="book-btn">Book Now</button>
        </div>
      ))}
    </div>
  )
}

/**
 * Component: Related services links (SEO internal linking)
 */
function RelatedServicesLinks({
  service,
  city,
  area,
}: {
  service: string
  city: string
  area?: string
}) {
  const relatedServices = getRelatedServices(service)

  return (
    <ul className="related-links">
      {relatedServices.map((s) => (
        <li key={s}>
          <a href={`/services/${s}/${city}${area ? `/${area}` : ''}`}>
            {s} in {city}
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * Component: Related cities links (SEO internal linking)
 */
function RelatedCitiesLinks({ service }: { service: string }) {
  const relatedCities = ['mumbai', 'delhi', 'bangalore', 'hyderabad', 'kolkata']

  return (
    <ul className="related-links">
      {relatedCities.map((c) => (
        <li key={c}>
          <a href={`/services/${service}/${c}`}>{service} in {c}</a>
        </li>
      ))}
    </ul>
  )
}

/**
 * Helper: Get related services for cross-linking
 */
function getRelatedServices(service: string): string[] {
  const serviceMap: Record<string, string[]> = {
    plumber: ['electrician', 'carpenter', 'ac-repair'],
    electrician: ['plumber', 'carpenter', 'house-cleaning'],
    'ac-repair': ['refrigerator-repair', 'washing-machine-repair', 'electrician'],
    carpenter: ['plumber', 'electrician', 'painter'],
  }
  return serviceMap[service] || ['plumber', 'electrician', 'carpenter']
}

/**
 * Error component
 */
function ErrorPage() {
  return (
    <div className="error-page">
      <h1>Service Not Found</h1>
      <p>Sorry, the service you're looking for is not available in your area.</p>
      <a href="/services">Back to Services</a>
    </div>
  )
}

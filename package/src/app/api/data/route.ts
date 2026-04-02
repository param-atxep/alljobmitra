import { NextResponse } from 'next/server'

import { NavLinkType } from '@/app/types/navlink'
import { ProjectType } from '@/app/types/project'
import { RecordType } from '@/app/types/record'
import { ReviewType } from '@/app/types/review'
import { SpecializeType } from '@/app/types/specialize'
import { PlanType } from '@/app/types/plan'
import { CategoryType } from '@/app/types/category'
import { FooterLinkType } from '@/app/types/footerlinks'
import { HeroType } from '@/app/types/hero'

const HeroData: HeroType[] = [
  {
    imgSrc: '/images/banner/blogforgeCover.webp',
  },
  {
    imgSrc: '/images/banner/gleamerCover.webp',
  },
  {
    imgSrc: '/images/banner/learnaxisCover.webp',
  },
  {
    imgSrc: '/images/banner/studiovaCover.webp',
  },
]

const NavLinkData: NavLinkType[] = [
  {
    label: 'Available Jobs',
    href: '/#jobs',
  },
  {
    label: 'Top Workers',
    href: '/#workers',
  },
  {
    label: 'Services',
    href: '/#services',
  },
  {
    label: 'How It Works',
    href: '/#howitworks',
  },
]

const ProjectData: ProjectType[] = [
  {
    coverImg: '/images/project/plumbing.webp',
    name: 'Plumbing Services',
  },
  {
    coverImg: '/images/project/electrical.webp',
    name: 'Electrical Work',
  },
  {
    coverImg: '/images/project/carpentry.webp',
    name: 'Carpentry & Repair',
  },
  {
    coverImg: '/images/project/cleaning.webp',
    name: 'Cleaning Services',
  },
  {
    coverImg: '/images/project/painting.webp',
    name: 'Painting & Renovation',
  },
  {
    coverImg: '/images/project/ac-repair.webp',
    name: 'AC & Refrigeration',
  },
  {
    coverImg: '/images/project/landscaping.webp',
    name: 'Landscaping',
  },
]

const RecordData: RecordType[] = [
  {
    imgSrc: '/images/records/star.svg',
    digit: '4.8 Rating',
    desc: 'Rated by 500+ customers across Pune region',
  },
  {
    imgSrc: '/images/records/user.svg',
    digit: '250+ Workers',
    desc: 'Verified and trusted service professionals in your area',
  },
  {
    imgSrc: '/images/records/cart.svg',
    digit: '1000+ Jobs',
    desc: 'Successfully completed projects with customer satisfaction',
  },
  {
    imgSrc: '/images/records/star.svg',
    digit: '24/7 Support',
    desc: 'Round-the-clock customer support and job assistance',
  },
];


const ReviewData: ReviewType[] = [
  {
    imgSrc: '/images/review/daniel.webp',
    name: 'Rajesh Sharma',
    rating: 4.9,
    desc: 'ALL JOB MITRA connected me with an excellent plumber. Professional, punctual, and affordable. Highly recommended!',
  },
  {
    imgSrc: '/images/review/sophia.webp',
    name: 'Priya Patel',
    rating: 4.8,
    desc: 'As a worker, ALL JOB MITRA helped me earn more with steady job opportunities. Great platform for service professionals!',
  },
  {
    imgSrc: '/images/review/marcus.webp',
    name: 'Amit Kumar',
    rating: 4.7,
    desc: 'Quick response, verified workers, and secure payment. ALL JOB MITRA made home repairs stress-free!',
  },
]

const SpecializeData: SpecializeType[] = [
  {
    imgSrc: '/images/specialization/webdesign.svg',
    title: 'Home Repairs',
    desc: 'Plumbing, electrical, carpentry, and general maintenance solutions.',
  },
  {
    imgSrc: '/images/specialization/logodesign.svg',
    title: 'Cleaning & Maintenance',
    desc: 'Deep cleaning, regular maintenance, and sanitization services.',
  },
  {
    imgSrc: '/images/specialization/mobileapp.svg',
    title: 'Renovation & Upgrades',
    desc: 'Painting, AC repairs, installation, and interior upgrades.',
  },
  {
    imgSrc: '/images/specialization/contentwrite.svg',
    title: 'Specialized Services',
    desc: 'HVAC, gardening, appliance repair, and expert consultations.',
  },
  {
    imgSrc: '/images/specialization/seooptimize.svg',
    title: 'Emergency Services',
    desc: '24/7 availability for urgent repairs and urgent maintenance needs.',
  },
  {
    imgSrc: '/images/specialization/digitalmarketing.svg',
    title: 'Contract Services',
    desc: 'Long-term service agreements for businesses and bulk projects.',
  },
]

const PlanData: PlanType[] = [
  {
    type: 'Customer',
    price: {
      monthly: 0,
      yearly: 0,
    },
    desc: 'For those who need services',
    option: [
      'Post unlimited job requests',
      'Browse 250+ verified workers',
      'Secure payment system',
      'Real-time job tracking',
      'Customer support 24/7',
    ],
  },
  {
    type: 'Worker',
    price: {
      monthly: 0,
      yearly: 0,
    },
    desc: 'For service professionals',
    option: [
      'Access to job listings',
      'Build your profile & portfolio',
      'Earn based on completed jobs',
      'Secure payment transfers',
      'Priority support included',
    ],
  },
]

const CategoryData: CategoryType[] = [
  {
    imgSrc: '/images/category/plumbing.webp',
    title: 'Plumbing',
  },
  {
    imgSrc: '/images/category/electrical.webp',
    title: 'Electrical',
  },
  {
    imgSrc: '/images/category/carpentry.webp',
    title: 'Carpentry',
  },
  {
    imgSrc: '/images/category/cleaning.webp',
    title: 'Cleaning',
  },
  {
    imgSrc: '/images/category/painting.webp',
    title: 'Painting',
  },
]

const FooterLinkData: FooterLinkType[] = [
  {
    section: 'Company',
    links: [
      {
        label: 'Available Jobs',
        href: '/#jobs',
      },
      {
        label: 'Top Workers',
        href: '/#workers',
      },
      {
        label: 'Services',
        href: '/#services',
      },
      {
        label: 'How It Works',
        href: '/#howitworks',
      },
    ],
  },
  {
    section: 'Support',
    links: [
      { label: 'Help center', href: '/help' },
      { label: 'Terms of service', href: '/terms' },
      { label: 'Legal', href: '/legal' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
]

export const GET = () => {
  return NextResponse.json({
    HeroData,
    NavLinkData,
    ProjectData,
    RecordData,
    ReviewData,
    SpecializeData,
    PlanData,
    CategoryData,
    FooterLinkData,
  })
}

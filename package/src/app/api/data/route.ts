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
    label: 'Projects',
    href: '/#project',
  },
  {
    label: 'Expertise',
    href: '/#expertise',
  },
  {
    label: 'Pricing',
    href: '/#pricing',
  },
  {
    label: 'Categories',
    href: '/#categories',
  },
]

const ProjectData: ProjectType[] = [
  {
    coverImg: '/images/project/blogforge.webp',
    name: 'Blog Forge',
  },
  {
    coverImg: '/images/project/gleamer.webp',
    name: 'Gleamer',
  },
  {
    coverImg: '/images/project/learnaxis.webp',
    name: 'Learnaxis',
  },
  {
    coverImg: '/images/project/studiova.webp',
    name: 'Studiova',
  },
  {
    coverImg: '/images/project/homely.webp',
    name: 'Homely',
  },
  {
    coverImg: '/images/project/awake.webp',
    name: 'Awake',
  },
  {
    coverImg: '/images/project/endeavor.webp',
    name: 'Endeavor',
  },
]

const RecordData: RecordType[] = [
  {
    imgSrc: '/images/records/star.svg',
    digit: '4.9 Rating',
    desc: 'Rated by 3,500+ clients on Google and Clutch platforms',
  },
  {
    imgSrc: '/images/records/user.svg',
    digit: '3,500+ Clients',
    desc: 'Trusted by global brands for design and digital solutions',
  },
  {
    imgSrc: '/images/records/cart.svg',
    digit: '$45M+ Revenue',
    desc: 'Generated through websites, apps, and marketing globally',
  },
  {
    imgSrc: '/images/records/star.svg',
    digit: '500+ Projects',
    desc: 'Delivered websites, branding, and full digital experiences worldwide',
  },
];


const ReviewData: ReviewType[] = [
  {
    imgSrc: '/images/review/daniel.webp',
    name: 'Daniel Reid',
    rating: 4.2,
    desc: 'ALL JOB MITRA nailed our website redesign. Clean layout, fast loading, and mobile-friendly. Highly recommended!',
  },
  {
    imgSrc: '/images/review/sophia.webp',
    name: 'Sophia Turner',
    rating: 4.5,
    desc: 'The UI/UX improvements boosted our user engagement and conversions. Truly a professional team!',
  },
  {
    imgSrc: '/images/review/marcus.webp',
    name: 'Marcus Lee',
    rating: 4.8,
    desc: 'They understood our brand vision perfectly and delivered a logo that stands out in our industry.',
  },
]

const SpecializeData: SpecializeType[] = [
  {
    imgSrc: '/images/specialization/webdesign.svg',
    title: 'Web Design',
    desc: 'Modern, responsive websites built to engage users and convert leads.',
  },
  {
    imgSrc: '/images/specialization/logodesign.svg',
    title: 'Logo Design',
    desc: 'Distinct, memorable logos crafted to define and elevate your brand.',
  },
  {
    imgSrc: '/images/specialization/mobileapp.svg',
    title: 'Mobile App Development',
    desc: 'Custom iOS and Android apps with seamless flow and functionality.',
  },
  {
    imgSrc: '/images/specialization/contentwrite.svg',
    title: 'Content Writing',
    desc: 'SEO-driven content designed to educate, engage, and boost visibility.',
  },
  {
    imgSrc: '/images/specialization/seooptimize.svg',
    title: 'SEO Optimization',
    desc: 'Proven SEO strategies that increase rankings, traffic, and brand reach.',
  },
  {
    imgSrc: '/images/specialization/digitalmarketing.svg',
    title: 'Digital Marketing',
    desc: 'Targeted digital campaigns to build awareness and grow your audience.',
  },
]

const PlanData: PlanType[] = [
  {
    type: 'Basic',
    price: {
      monthly: 9,
      yearly: 95,
    },
    desc: 'Ideal for freelancers and startups.',
    option: [
      'Consultation with strategy session',
      'Basic design and development',
      'One revision per project',
      'Responsive on all devices',
      'Email support included only',
    ],
  },
  {
    type: 'Pro',
    price: {
      monthly: 19,
      yearly: 185,
    },
    desc: 'Perfect for small growing teams.',
    option: [
      'Advanced project planning support',
      'Premium design and development',
      'Three revisions per project',
      'Fully responsive and optimized',
      'Priority email and chat support',
    ],
  },
]

const CategoryData: CategoryType[] = [
  {
    imgSrc: '/images/category/webdev.webp',
    title: 'Web Design',
  },
  {
    imgSrc: '/images/category/logods.webp',
    title: 'Logo Design',
  },
  {
    imgSrc: '/images/category/mobileapp.webp',
    title: 'Mobile App Development',
  },
  {
    imgSrc: '/images/category/contentwrite.webp',
    title: 'Content Writing',
  },
  {
    imgSrc: '/images/category/digitalmarket.webp',
    title: 'Digital Marketing',
  },
]

const FooterLinkData: FooterLinkType[] = [
  {
    section: 'Company',
    links: [
      {
        label: 'Projects',
        href: '/#project',
      },
      {
        label: 'Expertise',
        href: '/#expertise',
      },
      {
        label: 'Pricing',
        href: '/#pricing',
      },
      {
        label: 'Categories',
        href: '/#categories',
      },
    ],
  },
  {
    section: 'Support',
    links: [
      { label: 'Help center', href: '/' },
      { label: 'Terms of service', href: '/' },
      { label: 'Legal', href: '/' },
      { label: 'Privacy Policy', href: '/' },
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

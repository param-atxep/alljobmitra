import { prisma } from '../src/lib/db'

async function main() {
  console.log('🌱 Seeding database...')

  // Service Categories
  const categories = [
    { name: 'Plumbing', slug: 'plumbing', icon: 'tabler:tool' },
    { name: 'Electrician', slug: 'electrician', icon: 'tabler:plug' },
    { name: 'Carpenter', slug: 'carpenter', icon: 'tabler:hammer' },
    { name: 'Painter', slug: 'painter', icon: 'tabler:paint' },
    { name: 'Cleaning', slug: 'cleaning', icon: 'tabler:broom' },
    { name: 'AC Repair', slug: 'ac-repair', icon: 'tabler:wind' },
    { name: 'Appliance Repair', slug: 'appliance-repair', icon: 'tabler:washing-machine' },
    { name: 'Delivery', slug: 'delivery', icon: 'tabler:truck' },
    { name: 'Driver', slug: 'driver', icon: 'tabler:car' },
    { name: 'Packers & Movers', slug: 'packers-movers', icon: 'tabler:box' },
    { name: 'Bike Mechanic', slug: 'bike-mechanic', icon: 'tabler:bike' },
    { name: 'Car Mechanic', slug: 'car-mechanic', icon: 'tabler:car' },
    { name: 'Mobile Repair', slug: 'mobile-repair', icon: 'tabler:phone' },
    { name: 'Computer Repair', slug: 'computer-repair', icon: 'tabler:devices' },
    { name: 'Cook', slug: 'cook', icon: 'tabler:cooking-pot' },
    { name: 'Maid', slug: 'maid', icon: 'tabler:user' },
    { name: 'Babysitter', slug: 'babysitter', icon: 'tabler:baby-bottle' },
    { name: 'Elder Care', slug: 'elder-care', icon: 'tabler:heart' },
    { name: 'Security Guard', slug: 'security-guard', icon: 'tabler:shield' },
    { name: 'CCTV Installation', slug: 'cctv-installation', icon: 'tabler:camera' },
    { name: 'Office Cleaning', slug: 'office-cleaning', icon: 'tabler:building' },
    { name: 'Helper Staff', slug: 'helper-staff', icon: 'tabler:users' },
    { name: 'Warehouse Workers', slug: 'warehouse-workers', icon: 'tabler:package' },
    { name: 'Photographer', slug: 'photographer', icon: 'tabler:camera-check' },
    { name: 'Decorator', slug: 'decorator', icon: 'tabler:palette' },
    { name: 'DJ', slug: 'dj', icon: 'tabler:music' },
  ]

  for (const category of categories) {
    await prisma.serviceCategory.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        name: category.name,
        slug: category.slug,
        icon: category.icon,
        isActive: true,
      },
    })
  }

  console.log('✅ Seeded 26 service categories')
  console.log('✨ Database seeding completed!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

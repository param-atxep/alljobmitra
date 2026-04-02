'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Icon } from '@iconify/react'

export default function DashboardPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  if (status === 'loading') {
    return <div className='min-h-screen flex items-center justify-center'>Loading...</div>
  }

  if (!session) {
    router.push('/auth/login')
    return null
  }

  const isWorker = session.user.role === 'WORKER'

  return (
    <div className='min-h-screen bg-gray-50'>
      {/* Header */}
      <header className='bg-white shadow'>
        <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6'>
          <div className='flex justify-between items-center'>
            <h1 className='text-3xl font-bold'>Dashboard</h1>
            <div className='flex items-center gap-4'>
              <span className='text-gray-600'>{session.user.name}</span>
              <img
                src={session.user.image || 'https://via.placeholder.com/40'}
                alt='Profile'
                className='w-10 h-10 rounded-full'
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12'>
        <div className='grid gap-6'>
          {/* Quick Stats */}
          <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
            <div className='bg-white rounded-xl shadow p-6'>
              <div className='flex items-center justify-between'>
                <div>
                  <p className='text-sm text-gray-600 mb-2'>Active Bookings</p>
                  <p className='text-3xl font-bold'>0</p>
                </div>
                <Icon
                  icon='tabler:briefcase'
                  width={40}
                  height={40}
                  className='text-primary/20'
                />
              </div>
            </div>

            <div className='bg-white rounded-xl shadow p-6'>
              <div className='flex items-center justify-between'>
                <div>
                  <p className='text-sm text-gray-600 mb-2'>Total Earnings</p>
                  <p className='text-3xl font-bold'>₹0</p>
                </div>
                <Icon
                  icon='tabler:currency-rupee'
                  width={40}
                  height={40}
                  className='text-primary/20'
                />
              </div>
            </div>

            <div className='bg-white rounded-xl shadow p-6'>
              <div className='flex items-center justify-between'>
                <div>
                  <p className='text-sm text-gray-600 mb-2'>Rating</p>
                  <p className='text-3xl font-bold'>0.0</p>
                </div>
                <Icon
                  icon='tabler:star'
                  width={40}
                  height={40}
                  className='text-primary/20'
                />
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
            {isWorker ? (
              <>
                <Link href='/jobs'>
                  <div className='bg-white rounded-xl shadow p-6 hover:shadow-lg transition cursor-pointer'>
                    <Icon
                      icon='tabler:briefcase'
                      width={40}
                      height={40}
                      className='text-primary mb-4'
                    />
                    <h3 className='text-lg font-semibold mb-2'>Browse Jobs</h3>
                    <p className='text-gray-600 text-sm'>Find job opportunities in your area</p>
                  </div>
                </Link>

                <Link href='/profile'>
                  <div className='bg-white rounded-xl shadow p-6 hover:shadow-lg transition cursor-pointer'>
                    <Icon
                      icon='tabler:user'
                      width={40}
                      height={40}
                      className='text-primary mb-4'
                    />
                    <h3 className='text-lg font-semibold mb-2'>My Profile</h3>
                    <p className='text-gray-600 text-sm'>Manage your profile and skills</p>
                  </div>
                </Link>
              </>
            ) : (
              <>
                <Link href='/post-job'>
                  <div className='bg-white rounded-xl shadow p-6 hover:shadow-lg transition cursor-pointer'>
                    <Icon
                      icon='tabler:plus'
                      width={40}
                      height={40}
                      className='text-primary mb-4'
                    />
                    <h3 className='text-lg font-semibold mb-2'>Post a Job</h3>
                    <p className='text-gray-600 text-sm'>Find workers for your project</p>
                  </div>
                </Link>

                <Link href='/browse-workers'>
                  <div className='bg-white rounded-xl shadow p-6 hover:shadow-lg transition cursor-pointer'>
                    <Icon
                      icon='tabler:users'
                      width={40}
                      height={40}
                      className='text-primary mb-4'
                    />
                    <h3 className='text-lg font-semibold mb-2'>Browse Workers</h3>
                    <p className='text-gray-600 text-sm'>View available workers near you</p>
                  </div>
                </Link>
              </>
            )}

            <Link href='/bookings'>
              <div className='bg-white rounded-xl shadow p-6 hover:shadow-lg transition cursor-pointer'>
                <Icon
                  icon='tabler:calendar'
                  width={40}
                  height={40}
                  className='text-primary mb-4'
                />
                <h3 className='text-lg font-semibold mb-2'>My Bookings</h3>
                <p className='text-gray-600 text-sm'>View all your bookings</p>
              </div>
            </Link>

            <Link href='/messages'>
              <div className='bg-white rounded-xl shadow p-6 hover:shadow-lg transition cursor-pointer'>
                <Icon
                  icon='tabler:message'
                  width={40}
                  height={40}
                  className='text-primary mb-4'
                />
                <h3 className='text-lg font-semibold mb-2'>Messages</h3>
                <p className='text-gray-600 text-sm'>Chat with your bookings</p>
              </div>
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

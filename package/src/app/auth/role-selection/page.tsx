'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { Icon } from '@iconify/react'

export default function RoleSelectionPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRoleSelection = async (role: 'WORKER' | 'CUSTOMER') => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await axios.post('/api/auth/role', { role })

      if (!response.data.success) {
        setError(response.data.message)
        return
      }

      // Redirect based on role
      if (role === 'WORKER') {
        router.push('/onboarding/worker')
      } else {
        router.push('/onboarding/customer')
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5'>
      <div className='w-full max-w-2xl'>
        <div className='bg-white rounded-2xl shadow-xl p-8'>
          <h1 className='text-3xl font-bold text-center mb-2'>Choose Your Role</h1>
          <p className='text-center text-gray-600 mb-12'>
            Tell us how you want to use ALL JOB MITRA
          </p>

          {error && (
            <div className='mb-6 p-4 bg-red-50 border border-red-200 rounded-lg'>
              <p className='text-red-700 text-sm'>{error}</p>
            </div>
          )}

          <div className='grid md:grid-cols-2 gap-6'>
            {/* Customer Card */}
            <button
              onClick={() => handleRoleSelection('CUSTOMER')}
              disabled={isLoading}
              className='p-8 border-2 border-gray-200 rounded-xl hover:border-primary hover:bg-primary/5 transition disabled:opacity-50 text-left'
            >
              <Icon
                icon='tabler:briefcase'
                width={48}
                height={48}
                className='text-primary mb-4'
              />
              <h2 className='text-2xl font-bold mb-2'>I'm Hiring</h2>
              <p className='text-gray-600 mb-4'>
                Find skilled workers for your projects
              </p>
              <ul className='space-y-2 text-sm text-gray-600'>
                <li className='flex items-center'>
                  <Icon icon='tabler:check' width={20} height={20} className='mr-2 text-primary' />
                  Post jobs
                </li>
                <li className='flex items-center'>
                  <Icon icon='tabler:check' width={20} height={20} className='mr-2 text-primary' />
                  Browse workers
                </li>
                <li className='flex items-center'>
                  <Icon icon='tabler:check' width={20} height={20} className='mr-2 text-primary' />
                  Manage bookings
                </li>
              </ul>
            </button>

            {/* Worker Card */}
            <button
              onClick={() => handleRoleSelection('WORKER')}
              disabled={isLoading}
              className='p-8 border-2 border-gray-200 rounded-xl hover:border-primary hover:bg-primary/5 transition disabled:opacity-50 text-left'
            >
              <Icon
                icon='tabler:tool'
                width={48}
                height={48}
                className='text-primary mb-4'
              />
              <h2 className='text-2xl font-bold mb-2'>I'm Looking for Work</h2>
              <p className='text-gray-600 mb-4'>
                Showcase your skills and find jobs
              </p>
              <ul className='space-y-2 text-sm text-gray-600'>
                <li className='flex items-center'>
                  <Icon icon='tabler:check' width={20} height={20} className='mr-2 text-primary' />
                  Build profile
                </li>
                <li className='flex items-center'>
                  <Icon icon='tabler:check' width={20} height={20} className='mr-2 text-primary' />
                  Browse jobs
                </li>
                <li className='flex items-center'>
                  <Icon icon='tabler:check' width={20} height={20} className='mr-2 text-primary' />
                  Earn money
                </li>
              </ul>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

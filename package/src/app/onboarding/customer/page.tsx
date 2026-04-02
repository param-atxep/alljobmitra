'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { useSession } from 'next-auth/react'
import { CustomerProfileSchema, type CustomerProfileInput } from '@/lib/validation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

export default function CustomerOnboardingPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CustomerProfileInput>({
    resolver: zodResolver(CustomerProfileSchema),
  })

  if (!session) {
    return <div>Loading...</div>
  }

  const onSubmit = async (data: CustomerProfileInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await axios.post('/api/profile/customer', data)

      if (!response.data.success) {
        setError(response.data.message)
        return
      }

      // Redirect to dashboard
      router.push('/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='max-w-2xl mx-auto py-12 px-4'>
        <div className='bg-white rounded-2xl shadow-xl p-8'>
          <h1 className='text-3xl font-bold mb-2'>Complete Your Profile</h1>
          <p className='text-gray-600 mb-8'>
            Help us get to know you better so we can match you with the right workers
          </p>

          {error && (
            <div className='mb-6 p-4 bg-red-50 border border-red-200 rounded-lg'>
              <p className='text-red-700 text-sm'>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className='space-y-6'>
            {/* Contact Information */}
            <div className='border-b pb-6'>
              <h2 className='text-lg font-semibold mb-4'>Contact Information</h2>
              <div className='space-y-4'>
                <div>
                  <label className='block text-sm font-medium mb-2'>
                    Full Name
                  </label>
                  <input
                    {...register('name')}
                    type='text'
                    placeholder='John Doe'
                    className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                  />
                  {errors.name && (
                    <p className='text-red-600 text-sm mt-1'>{errors.name.message}</p>
                  )}
                </div>

                <div>
                  <label className='block text-sm font-medium mb-2'>
                    Phone Number
                  </label>
                  <input
                    {...register('phone')}
                    type='tel'
                    placeholder='9876543210'
                    className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                  />
                  {errors.phone && (
                    <p className='text-red-600 text-sm mt-1'>{errors.phone.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Address */}
            <div className='border-b pb-6'>
              <h2 className='text-lg font-semibold mb-4'>Address</h2>
              <div className='space-y-4'>
                <div>
                  <label className='block text-sm font-medium mb-2'>
                    Full Address
                  </label>
                  <textarea
                    {...register('address')}
                    placeholder='123 Main Street'
                    rows={3}
                    className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                  />
                  {errors.address && (
                    <p className='text-red-600 text-sm mt-1'>{errors.address.message}</p>
                  )}
                </div>

                <div className='grid grid-cols-2 gap-4'>
                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      City
                    </label>
                    <input
                      {...register('city')}
                      type='text'
                      placeholder='Pune'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                    {errors.city && (
                      <p className='text-red-600 text-sm mt-1'>{errors.city.message}</p>
                    )}
                  </div>

                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      State
                    </label>
                    <input
                      {...register('state')}
                      type='text'
                      placeholder='Maharashtra'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                    {errors.state && (
                      <p className='text-red-600 text-sm mt-1'>{errors.state.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className='block text-sm font-medium mb-2'>
                    Pincode
                  </label>
                  <input
                    {...register('pincode')}
                    type='text'
                    placeholder='411001'
                    className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                  />
                  {errors.pincode && (
                    <p className='text-red-600 text-sm mt-1'>{errors.pincode.message}</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type='submit'
              disabled={isLoading}
              className='w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50'
            >
              {isLoading ? 'Completing setup...' : 'Complete Setup'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

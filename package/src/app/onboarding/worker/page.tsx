'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { useSession } from 'next-auth/react'
import { WorkerProfileSchema, type WorkerProfileInput } from '@/lib/validation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Icon } from '@iconify/react'

const SERVICES = [
  'Plumbing',
  'Electrician',
  'Carpenter',
  'Painter',
  'Cleaning',
  'AC Repair',
  'Appliance Repair',
  'Delivery',
  'Driver',
  'Packers & Movers',
  'Bike Mechanic',
  'Car Mechanic',
  'Mobile Repair',
  'Computer Repair',
  'Cook',
  'Maid',
  'Babysitter',
  'Elder Care',
  'Security Guard',
  'CCTV Installation',
  'Office Cleaning',
  'Helper Staff',
  'Warehouse Workers',
  'Photographer',
  'Decorator',
  'DJ',
]

export default function WorkerOnboardingPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [step, setStep] = useState(1)

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<Partial<WorkerProfileInput>>({
    resolver: zodResolver(WorkerProfileSchema),
  })

  if (!session) {
    return <div>Loading...</div>
  }

  const onSubmit = async (data: Partial<WorkerProfileInput>) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await axios.post('/api/profile/worker', {
        ...data,
        skills: selectedSkills,
      })

      if (!response.data.success) {
        setError(response.data.message)
        return
      }

      // Show message about admin approval
      router.push('/waiting-approval')
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(selectedSkills.filter((s) => s !== skill))
    } else {
      setSelectedSkills([...selectedSkills, skill])
    }
  }

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='max-w-2xl mx-auto py-12 px-4'>
        <div className='bg-white rounded-2xl shadow-xl p-8'>
          {/* Progress Bar */}
          <div className='mb-8'>
            <div className='flex items-center justify-between mb-4'>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${step >= 1 ? 'bg-primary text-white' : 'bg-gray-200'}`}>
                1
              </div>
              <div className={`flex-1 h-1 mx-2 ${step >= 2 ? 'bg-primary' : 'bg-gray-200'}`}></div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${step >= 2 ? 'bg-primary text-white' : 'bg-gray-200'}`}>
                2
              </div>
              <div className={`flex-1 h-1 mx-2 ${step >= 3 ? 'bg-primary' : 'bg-gray-200'}`}></div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${step >= 3 ? 'bg-primary text-white' : 'bg-gray-200'}`}>
                3
              </div>
            </div>
          </div>

          <h1 className='text-3xl font-bold mb-2'>Become a Service Provider</h1>
          <p className='text-gray-600 mb-8'>
            Complete your profile to start receiving job opportunities
          </p>

          {error && (
            <div className='mb-6 p-4 bg-red-50 border border-red-200 rounded-lg'>
              <p className='text-red-700 text-sm'>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className='space-y-6'>
            {/* Step 1: Basic Info */}
            {step === 1 && (
              <div>
                <h2 className='text-lg font-semibold mb-4'>Basic Information</h2>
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

                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      Emergency Contact Number
                    </label>
                    <input
                      {...register('referencePhone')}
                      type='tel'
                      placeholder='9876543210'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                  </div>
                </div>

                <button
                  type='button'
                  onClick={() => setStep(2)}
                  className='mt-6 w-full px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90'
                >
                  Continue
                </button>
              </div>
            )}

            {/* Step 2: Identity & Address */}
            {step === 2 && (
              <div>
                <h2 className='text-lg font-semibold mb-4'>Identity & Address</h2>
                <div className='bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4'>
                  <p className='text-sm text-blue-700'>
                    ⓘ Aadhaar and PAN verification is required for trust and security
                  </p>
                </div>

                <div className='space-y-4'>
                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      Aadhaar Number (12 digits)
                    </label>
                    <input
                      {...register('aadhaarNumber')}
                      type='text'
                      placeholder='123456789012'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                  </div>

                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      PAN Number
                    </label>
                    <input
                      {...register('panNumber')}
                      type='text'
                      placeholder='XXXXX0000X'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                  </div>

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
                  </div>

                  <div className='grid grid-cols-2 gap-4'>
                    <div>
                      <label className='block text-sm font-medium mb-2'>City</label>
                      <input
                        {...register('city')}
                        type='text'
                        placeholder='Pune'
                        className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                      />
                    </div>
                    <div>
                      <label className='block text-sm font-medium mb-2'>State</label>
                      <input
                        {...register('state')}
                        type='text'
                        placeholder='Maharashtra'
                        className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                      />
                    </div>
                  </div>

                  <div>
                    <label className='block text-sm font-medium mb-2'>Pincode</label>
                    <input
                      {...register('pincode')}
                      type='text'
                      placeholder='411001'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                  </div>
                </div>

                <div className='flex gap-4 mt-6'>
                  <button
                    type='button'
                    onClick={() => setStep(1)}
                    className='flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50'
                  >
                    Back
                  </button>
                  <button
                    type='button'
                    onClick={() => setStep(3)}
                    className='flex-1 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90'
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Skills & Rate */}
            {step === 3 && (
              <div>
                <h2 className='text-lg font-semibold mb-4'>Skills & Rate</h2>
                
                <div className='mb-6'>
                  <label className='block text-sm font-medium mb-3'>
                    Select Your Services (Choose at least 1)
                  </label>
                  <div className='grid grid-cols-2 gap-2'>
                    {SERVICES.map((service) => (
                      <button
                        key={service}
                        type='button'
                        onClick={() => toggleSkill(service)}
                        className={`p-3 rounded-lg border-2 text-sm font-medium transition ${
                          selectedSkills.includes(service)
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-primary'
                        }`}
                      >
                        {service}
                      </button>
                    ))}
                  </div>
                </div>

                <div className='space-y-4'>
                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      Years of Experience
                    </label>
                    <input
                      {...register('experience')}
                      type='text'
                      placeholder='e.g., 5 years'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                  </div>

                  <div>
                    <label className='block text-sm font-medium mb-2'>
                      Hourly Rate (₹)
                    </label>
                    <input
                      {...register('hourlyRate', { valueAsNumber: true })}
                      type='number'
                      placeholder='500'
                      className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
                    />
                  </div>
                </div>

                <div className='flex gap-4 mt-6'>
                  <button
                    type='button'
                    onClick={() => setStep(2)}
                    className='flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50'
                  >
                    Back
                  </button>
                  <button
                    type='submit'
                    disabled={isLoading || selectedSkills.length === 0}
                    className='flex-1 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50'
                  >
                    {isLoading ? 'Submitting...' : 'Submit for Approval'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}

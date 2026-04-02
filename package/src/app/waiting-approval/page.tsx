'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Icon } from '@iconify/react'

export default function WaitingApprovalPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    // In a real app, you would check the worker profile status
    // and redirect once approved
  }, [])

  return (
    <div className='min-h-screen bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center'>
      <div className='bg-white rounded-2xl shadow-xl p-8 max-w-md text-center'>
        <div className='mb-6'>
          <Icon
            icon='tabler:check-circle'
            width={80}
            height={80}
            className='text-primary mx-auto'
          />
        </div>

        <h1 className='text-3xl font-bold mb-4'>Application Submitted!</h1>

        <p className='text-gray-600 mb-6'>
          Thank you for submitting your profile. Our team is reviewing your information and will approve your account within 24-48 hours.
        </p>

        <div className='bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6'>
          <p className='text-sm text-blue-700'>
            ✓ All documents received<br/>
            ✓ Under review<br/>
            ⏳ Waiting for approval
          </p>
        </div>

        <p className='text-sm text-gray-600 mb-8'>
          We'll send you an email once your profile is approved. You can start receiving job offers immediately.
        </p>

        <button
          onClick={() => router.push('/dashboard')}
          className='w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90'
        >
          Go to Dashboard
        </button>

        <p className='text-xs text-gray-500 mt-4'>
          Questions? Contact us at support@alljobmitra.com
        </p>
      </div>
    </div>
  )
}

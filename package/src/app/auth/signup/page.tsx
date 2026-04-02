'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import Link from 'next/link'
import { SignupSchema, type SignupInput } from '@/lib/validation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import axios from 'axios'

export default function SignupPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(SignupSchema),
  })

  const onSubmit = async (data: SignupInput) => {
    setIsLoading(true)
    setError(null)

    try {
      // Create user
      const response = await axios.post('/api/auth/signup', {
        name: data.name,
        email: data.email,
        password: data.password,
      })

      if (!response.data.success) {
        setError(response.data.message)
        return
      }

      // Auto sign in after signup
      const result = await signIn('credentials', {
        email: data.email,
        password: data.password,
        redirect: false,
      })

      if (result?.ok) {
        router.push('/auth/role-selection')
      } else {
        router.push('/auth/login')
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5'>
      <div className='w-full max-w-md'>
        <div className='bg-white rounded-2xl shadow-xl p-8'>
          <h1 className='text-3xl font-bold text-center mb-2'>Get Started</h1>
          <p className='text-center text-gray-600 mb-8'>ALL JOB MITRA - Har Kaam Ka Mitr 🇮🇳</p>

          {error && (
            <div className='mb-6 p-4 bg-red-50 border border-red-200 rounded-lg'>
              <p className='text-red-700 text-sm'>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className='space-y-4'>
            <div>
              <label htmlFor='name' className='block text-sm font-medium mb-2'>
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
              <label htmlFor='email' className='block text-sm font-medium mb-2'>
                Email Address
              </label>
              <input
                {...register('email')}
                type='email'
                placeholder='you@example.com'
                className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
              />
              {errors.email && (
                <p className='text-red-600 text-sm mt-1'>{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor='password' className='block text-sm font-medium mb-2'>
                Password
              </label>
              <input
                {...register('password')}
                type='password'
                placeholder='••••••••'
                className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
              />
              {errors.password && (
                <p className='text-red-600 text-sm mt-1'>{errors.password.message}</p>
              )}
            </div>

            <div>
              <label htmlFor='confirmPassword' className='block text-sm font-medium mb-2'>
                Confirm Password
              </label>
              <input
                {...register('confirmPassword')}
                type='password'
                placeholder='••••••••'
                className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary'
              />
              {errors.confirmPassword && (
                <p className='text-red-600 text-sm mt-1'>{errors.confirmPassword.message}</p>
              )}
            </div>

            <button
              type='submit'
              disabled={isLoading}
              className='w-full px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50'
            >
              {isLoading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className='mt-6 space-y-3'>
            <button
              onClick={() => signIn('google', { redirectTo: '/auth/role-selection' })}
              className='w-full px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50'
            >
              Sign up with Google
            </button>
            <button
              onClick={() => signIn('github', { redirectTo: '/auth/role-selection' })}
              className='w-full px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50'
            >
              Sign up with GitHub
            </button>
          </div>

          <p className='mt-6 text-center text-sm'>
            Already have an account?{' '}
            <Link href='/auth/login' className='text-primary font-medium hover:underline'>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

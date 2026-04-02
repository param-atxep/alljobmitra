'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { LoginSchema, type LoginInput } from '@/lib/validation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

export default function LoginPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
  })

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const result = await signIn('credentials', {
        email: data.email,
        password: data.password,
        redirect: false,
      })

      if (!result?.ok) {
        setError(result?.error || 'Invalid credentials')
        return
      }

      router.push('/dashboard')
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5'>
      <div className='w-full max-w-md'>
        <div className='bg-white rounded-2xl shadow-xl p-8'>
          <h1 className='text-3xl font-bold text-center mb-2'>Welcome Back</h1>
          <p className='text-center text-gray-600 mb-8'>ALL JOB MITRA</p>

          {error && (
            <div className='mb-6 p-4 bg-red-50 border border-red-200 rounded-lg'>
              <p className='text-red-700 text-sm'>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className='space-y-4'>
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

            <button
              type='submit'
              disabled={isLoading}
              className='w-full px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50'
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className='mt-6 space-y-3'>
            <button
              onClick={() => signIn('google', { redirectTo: '/dashboard' })}
              className='w-full px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50'
            >
              Sign in with Google
            </button>
            <button
              onClick={() => signIn('github', { redirectTo: '/dashboard' })}
              className='w-full px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50'
            >
              Sign in with GitHub
            </button>
          </div>

          <p className='mt-6 text-center text-sm'>
            Don't have an account?{' '}
            <Link href='/auth/signup' className='text-primary font-medium hover:underline'>
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

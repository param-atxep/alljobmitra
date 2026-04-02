import { useState, useCallback } from 'react'
import axios, { AxiosError } from 'axios'
import { ApiResponse } from '@/lib/types'

interface UseApiOptions {
  onSuccess?: (data: any) => void
  onError?: (error: string) => void
}

export function useApi<T = any>(
  url: string,
  options?: UseApiOptions
) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const execute = useCallback(
    async (method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', body?: any) => {
      setLoading(true)
      setError(null)

      try {
        const response = await axios({
          method,
          url,
          data: body,
        })

        const result: ApiResponse<T> = response.data

        if (result.success && result.data) {
          setData(result.data)
          options?.onSuccess?.(result.data)
          return result.data
        } else {
          const errorMsg = result.message || 'An error occurred'
          setError(errorMsg)
          options?.onError?.(errorMsg)
          return null
        }
      } catch (err) {
        const errorMsg =
          (err as AxiosError<ApiResponse>)?.response?.data?.message ||
          'An error occurred'
        setError(errorMsg as string)
        options?.onError?.(errorMsg as string)
        return null
      } finally {
        setLoading(false)
      }
    },
    [url, options]
  )

  return {
    data,
    loading,
    error,
    execute,
    get: () => execute('GET'),
    post: (body: any) => execute('POST', body),
    put: (body: any) => execute('PUT', body),
    delete: () => execute('DELETE'),
  }
}

export function useMutation<T = any>(
  url: string,
  method: 'POST' | 'PUT' | 'DELETE' = 'POST',
  options?: UseApiOptions
) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const execute = useCallback(
    async (body?: any) => {
      setLoading(true)
      setError(null)

      try {
        const response = await axios({
          method,
          url,
          data: body,
        })

        const result: ApiResponse<T> = response.data

        if (result.success) {
          options?.onSuccess?.(result.data)
          return result.data
        } else {
          const errorMsg = result.message || 'An error occurred'
          setError(errorMsg)
          options?.onError?.(errorMsg)
          return null
        }
      } catch (err) {
        const errorMsg =
          (err as AxiosError<ApiResponse>)?.response?.data?.message ||
          'An error occurred'
        setError(errorMsg as string)
        options?.onError?.(errorMsg as string)
        return null
      } finally {
        setLoading(false)
      }
    },
    [url, method, options]
  )

  return {
    execute,
    loading,
    error,
  }
}

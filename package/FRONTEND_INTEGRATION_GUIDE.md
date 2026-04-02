# Frontend Implementation Guide - Job System

## Quick Start

This guide shows how to integrate the job management APIs into React components.

---

## Using the Custom API Hook

All API calls use the `useApi` custom hook:

```typescript
import { useApi } from '@/hooks/useApi'

export function MyComponent() {
  const api = useApi()

  const handleCreateJob = async () => {
    const response = await api.post('/api/jobs', {
      title: 'Fix plumbing',
      categoryId: 'cat-123',
      location: 'Mumbai',
      latitude: 19.0760,
      longitude: 72.8777,
      scheduledDate: new Date().toISOString(),
    })

    if (response.ok) {
      console.log('Job created:', response.data)
    } else {
      console.error('Error:', response.message)
    }
  }

  return <button onClick={handleCreateJob}>Create Job</button>
}
```

---

## Common Patterns

### 1. Loading States
```typescript
const { data, loading, error } = api.useQuery(`/api/jobs?status=ACTIVE`)

if (loading) return <LoadingSpinner />
if (error) return <ErrorMessage message={error} />
return <JobList jobs={data} />
```

### 2. Mutations (POST/PUT)
```typescript
const { mutate, loading } = api.useMutation()

const handleAccept = async (requestId) => {
  const result = await mutate(`/api/jobs/requests/${requestId}`, {
    status: 'ACCEPTED',
  }, 'PUT')

  if (result.ok) {
    showSuccess('Job accepted!')
  }
}
```

### 3. Error Handling
```typescript
try {
  const response = await api.post('/api/jobs', jobData)
  if (!response.ok) {
    // Validation error, show message
    notify.error(response.message)
  } else {
    // Success
    router.push(`/dashboard/jobs/${response.data.id}`)
  }
} catch (error) {
  // Network error
  notify.error('Network error')
}
```

---

## Feature Implementation Examples

### Create Job (Customer)

**Component:** `/src/app/dashboard/customer/create-job.tsx`

```typescript
'use client'

import { useState } from 'react'
import { useApi } from '@/hooks/useApi'
import { useRouter } from 'next/navigation'

export function CreateJobForm() {
  const api = useApi()
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (formData) => {
    setLoading(true)
    try {
      const response = await api.post('/api/jobs', {
        title: formData.title,
        description: formData.description,
        categoryId: formData.categoryId,
        location: formData.location,
        latitude: formData.lat,
        longitude: formData.lng,
        scheduledDate: formData.date.toISOString(),
        customerBudget: formData.budget,
      })

      if (response.ok) {
        // Trigger matching
        await api.post('/api/jobs/match', {
          jobId: response.data.id,
          radius: 10,
          limit: 10,
        })

        router.push(`/dashboard/jobs/${response.data.id}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* Form fields */}
      <button disabled={loading}>{loading ? 'Creating...' : 'Create Job'}</button>
    </form>
  )
}
```

---

### Job Requests (Customer View)

**Component:** `/src/app/dashboard/customer/job-requests.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'
import { useEffect, useState } from 'react'

export function JobRequestsCard({ jobId, matchedWorkers }) {
  const api = useApi()
  const [sending, setSending] = useState(false)

  const handleSendRequests = async () => {
    setSending(true)
    try {
      const response = await api.post('/api/jobs/requests', {
        jobId,
        workerIds: matchedWorkers.slice(0, 5).map(w => w.workerId),
      })

      if (response.ok) {
        // Refetch requests
        window.location.reload()
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="card">
      <h3>Send to Workers</h3>
      <p>Found {matchedWorkers.length} workers nearby</p>
      <button onClick={handleSendRequests} disabled={sending}>
        {sending ? 'Sending...' : 'Send Job Requests'}
      </button>
    </div>
  )
}

export function RequestsList({ jobId }) {
  const { data: requests } = api.useQuery(`/api/jobs/requests?jobId=${jobId}`)

  return (
    <div>
      {requests?.map(req => (
        <div key={req.id} className="request-item">
          <h4>{req.worker.name}</h4>
          <p>Status: {req.status}</p>
          <p>Rating: {req.worker.averageRating} ⭐</p>
        </div>
      ))}
    </div>
  )
}
```

---

### Worker Job Requests (Worker View)

**Component:** `/src/app/dashboard/worker/pending-requests.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'
import { useState } from 'react'

export function PendingRequests() {
  const api = useApi()
  const { data: requests, refetch } = api.useQuery('/api/workers/jobs?tab=pending')
  const [responding, setResponding] = useState<string | null>(null)

  const handleRespond = async (requestId: string, status: 'ACCEPTED' | 'REJECTED') => {
    setResponding(requestId)
    try {
      const response = await api.put(`/api/jobs/requests/${requestId}`, {
        status,
      })

      if (response.ok) {
        refetch()
      }
    } finally {
      setResponding(null)
    }
  }

  return (
    <div>
      <h2>Pending Job Requests ({requests?.length})</h2>
      {requests?.map(req => (
        <div key={req.requestId} className="request-card">
          <div>
            <h3>{req.title}</h3>
            <p>📍 {req.location}</p>
            <p>💰 ₹{req.price}</p>
            <div className="customer-info">
              <img src={req.customer.image} alt={req.customer.name} />
              <div>
                <p>{req.customer.name}</p>
                <p>{req.customer.phone}</p>
              </div>
            </div>
          </div>
          <div className="actions">
            <button
              onClick={() => handleRespond(req.requestId, 'ACCEPTED')}
              disabled={responding === req.requestId}
              className="btn-success"
            >
              Accept
            </button>
            <button
              onClick={() => handleRespond(req.requestId, 'REJECTED')}
              disabled={responding === req.requestId}
              className="btn-danger"
            >
              Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
```

---

### Job Status Tracking (Worker View)

**Component:** `/src/app/dashboard/worker/active-job.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'
import { useEffect, useState } from 'react'

const STATUS_FLOW = [
  { status: 'ASSIGNED', label: 'Assigned', icon: '✓' },
  { status: 'ON_THE_WAY', label: 'On the way', icon: '🚗' },
  { status: 'IN_PROGRESS', label: 'Working', icon: '🔧' },
  { status: 'COMPLETED', label: 'Completed', icon: '✅' },
]

export function ActiveJobCard({ jobId }) {
  const api = useApi()
  const { data: job } = api.useQuery(`/api/jobs/${jobId}`)
  const [updating, setUpdating] = useState(false)

  const handleStatusUpdate = async (newStatus) => {
    setUpdating(true)
    try {
      await api.put(`/api/jobs/${jobId}`, {
        status: newStatus,
        notes: `Status updated to ${newStatus}`,
      })
      window.location.reload()
    } finally {
      setUpdating(false)
    }
  }

  if (!job) return <div>Loading...</div>

  const currentIndex = STATUS_FLOW.findIndex(s => s.status === job.status)
  const nextStatus = STATUS_FLOW[currentIndex + 1]?.status

  return (
    <div className="card">
      <h2>{job.title}</h2>
      
      <div className="status-flow">
        {STATUS_FLOW.map((s, i) => (
          <div
            key={s.status}
            className={`step ${i <= currentIndex ? 'active' : ''}`}
          >
            <div className="icon">{s.icon}</div>
            <div className="label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="customer-info">
        <h3>Customer</h3>
        <p>{job.customer.name}</p>
        <p>📞 {job.customer.phone}</p>
      </div>

      <div className="payment">
        <h3>Payment: ₹{job.price}</h3>
        <p>Due on completion</p>
      </div>

      {nextStatus && (
        <button
          onClick={() => handleStatusUpdate(nextStatus)}
          disabled={updating}
          className="btn-primary"
        >
          {updating ? 'Updating...' : `Mark as ${nextStatus?.replace('_', ' ')}`}
        </button>
      )}

      {job.status === 'COMPLETED' && (
        <button onClick={() => window.location.href = `/jobs/${jobId}/review`}>
          Add Review
        </button>
      )}
    </div>
  )
}
```

---

### Real-time Location Update (Worker)

**Component:** `/src/hooks/useWorkerLocation.ts`

```typescript
import { useEffect, useState } from 'react'
import { useApi } from './useApi'

export function useWorkerLocation() {
  const api = useApi()
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null)

  useEffect(() => {
    let watchId: number

    // Get initial location
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }
        setLocation(newLocation)
        updateWorkerLocation(newLocation)
      },
      (error) => console.error('Location error:', error)
    )

    // Watch location updates (every 5 minutes)
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const newLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }
        setLocation(newLocation)
        // Update only if significant change (100+ meters)
      },
      (error) => console.error('Location watch error:', error),
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 1000 * 60 * 5, // 5 minutes
      }
    )

    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId)
    }
  }, [])

  const updateWorkerLocation = async (loc) => {
    try {
      await api.put('/api/workers/status', {
        isOnline: true,
        latitude: loc.lat,
        longitude: loc.lng,
      })
    } catch (error) {
      console.error('Failed to update location:', error)
    }
  }

  return { location }
}

// Usage in component
export function WorkerActiveJob() {
  const { location } = useWorkerLocation()
  // ... rest of component
}
```

---

### Payment Processing (Customer)

**Component:** `/src/app/dashboard/customer/payment.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'
import { useState } from 'react'

export function PaymentCard({ jobId, amount }) {
  const api = useApi()
  const [method, setMethod] = useState<'CASH' | 'ONLINE' | 'WALLET'>('ONLINE')
  const [processing, setProcessing] = useState(false)

  const handlePayment = async () => {
    setProcessing(true)
    try {
      const response = await api.post('/api/payments', {
        jobId,
        method,
        amount,
      })

      if (response.ok) {
        if (method === 'ONLINE') {
          // Redirect to Razorpay
          const options = {
            key: process.env.NEXT_PUBLIC_RAZORPAY_KEY,
            order_id: response.data.transactionId,
            amount: amount * 100,
            currency: 'INR',
            handler: async (res) => {
              await api.put('/api/payments', {
                paymentId: response.data.paymentId,
                status: 'COMPLETED',
                transactionId: res.razorpay_payment_id,
              })
              showSuccess('Payment successful!')
            },
          }
          // Open Razorpay modal
          new window.Razorpay(options).open()
        } else {
          showSuccess(`Payment initiated via ${method}`)
        }
      }
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="payment-card">
      <h3>Payment Required</h3>
      <p className="amount">₹{amount}</p>

      <div className="methods">
        <label>
          <input
            type="radio"
            value="ONLINE"
            checked={method === 'ONLINE'}
            onChange={(e) => setMethod(e.target.value)}
          />
          Online Payment
        </label>
        <label>
          <input
            type="radio"
            value="CASH"
            checked={method === 'CASH'}
            onChange={(e) => setMethod(e.target.value)}
          />
          Pay in Cash
        </label>
        <label>
          <input
            type="radio"
            value="WALLET"
            checked={method === 'WALLET'}
            onChange={(e) => setMethod(e.target.value)}
          />
          Wallet
        </label>
      </div>

      <button onClick={handlePayment} disabled={processing} className="btn-primary">
        {processing ? 'Processing...' : `Pay ₹${amount}`}
      </button>
    </div>
  )
}
```

---

### Messaging (Chat)

**Component:** `/src/app/dashboard/chat/messaging.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'
import { useState, useEffect } from 'react'

export function JobChat({ jobId, otherUserId }) {
  const api = useApi()
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [sending, setSending] = useState(false)

  const { data: messages: fetchedMessages } = api.useQuery(
    `/api/messages?jobId=${jobId}&otherUserId=${otherUserId}`
  )

  useEffect(() => {
    if (fetchedMessages) {
      setMessages(fetchedMessages)
    }
  }, [fetchedMessages])

  const handleSend = async () => {
    if (!newMessage.trim()) return

    setSending(true)
    try {
      const response = await api.post('/api/messages', {
        jobId,
        recipientId: otherUserId,
        content: newMessage,
      })

      if (response.ok) {
        setMessages([...messages, response.data])
        setNewMessage('')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="chat-container">
      <div className="messages">
        {messages?.map(msg => (
          <div key={msg.id} className={`message ${msg.senderId === 'me' ? 'sent' : 'received'}`}>
            <p>{msg.content}</p>
            <small>{new Date(msg.createdAt).toLocaleTimeString()}</small>
          </div>
        ))}
      </div>

      <div className="input-area">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
        />
        <button onClick={handleSend} disabled={sending}>
          Send
        </button>
      </div>
    </div>
  )
}
```

---

### Reviews and Ratings

**Component:** `/src/app/dashboard/jobs/review.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'
import { useState } from 'react'

export function ReviewForm({ jobId, recipientName }) {
  const api = useApi()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const response = await api.post('/api/reviews', {
        jobId,
        rating,
        comment,
      })

      if (response.ok) {
        showSuccess('Review submitted!')
        window.location.href = `/dashboard/jobs/${jobId}`
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="review-form">
      <h2>Review for {recipientName}</h2>

      <div className="rating-input">
        <label>Rating</label>
        <div className="stars">
          {[1, 2, 3, 4, 5].map(star => (
            <button
              key={star}
              className={`star ${star <= rating ? 'active' : ''}`}
              onClick={() => setRating(star)}
            >
              ⭐
            </button>
          ))}
        </div>
      </div>

      <div className="comment-input">
        <label>Comment (optional)</label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your experience..."
          maxLength={500}
        />
      </div>

      <button onClick={handleSubmit} disabled={submitting} className="btn-primary">
        {submitting ? 'Submitting...' : 'Submit Review'}
      </button>
    </div>
  )
}
```

---

### Dashboard Overview

**Component:** `/src/app/dashboard/page.tsx`

```typescript
'use client'

import { useApi } from '@/hooks/useApi'

export function Dashboard() {
  const { data: dashboard } = api.useQuery('/api/dashboard')

  if (!dashboard) return <LoadingSpinner />

  return (
    <div className="dashboard">
      <h1>Welcome, {dashboard.userName}</h1>

      {dashboard.userRole === 'CUSTOMER' && (
        <div className="customer-dashboard">
          <div className="stats">
            <StatCard label="Active Jobs" value={dashboard.customer.activeJobs} />
            <StatCard label="Completed" value={dashboard.customer.completedJobs} />
            <StatCard label="Total Spent" value={`₹${dashboard.customer.totalSpent}`} />
            <StatCard label="Notifications" value={dashboard.customer.unreadNotifications} />
          </div>

          <RecentJobsList jobs={dashboard.customer.recentJobs} />
        </div>
      )}

      {dashboard.userRole === 'WORKER' && (
        <div className="worker-dashboard">
          <div className="stats">
            <StatCard label="Active Jobs" value={dashboard.worker.activeJobs} />
            <StatCard label="Earnings" value={`₹${dashboard.worker.totalEarnings}`} />
            <StatCard label="Rating" value={`${dashboard.worker.averageRating} ⭐`} />
            <StatCard label="Pending Requests" value={dashboard.worker.pendingRequests} />
          </div>

          <OnlineStatusToggle isOnline={dashboard.worker.isOnline} />
          <PendingRequestsList />
          <ActiveJobsList />
        </div>
      )}
    </div>
  )
}
```

---

## API Error Handling

Create a utility for consistent error handling:

```typescript
// src/lib/errorHandler.ts
export function handleApiError(error: any): string {
  if (error.response?.data?.message) {
    return error.response.data.message
  }

  if (error.message === 'Network Error') {
    return 'Network error. Please check your connection.'
  }

  return 'Something went wrong. Please try again.'
}

// Usage
try {
  await api.post(...)
} catch (error) {
  const message = handleApiError(error)
  showNotification(message, 'error')
}
```

---

## TypeScript Types

```typescript
// src/lib/types.ts (add to existing file)

export interface Job {
  id: string
  jobNumber: string
  title: string
  description: string
  category: ServiceCategory
  location: string
  latitude: number
  longitude: number
  status: JobStatus
  price: number
  customer: User
  worker?: WorkerProfile
  images?: string[]
  scheduledDate: Date
  createdAt: Date
  updatedAt: Date
}

export interface JobRequest {
  id: string
  jobId: string
  worker: WorkerProfile
  status: JobRequestStatus
  respondedAt?: Date
  createdAt: Date
}

export interface Notification {
  id: string
  userId: string
  type: NotificationType
  title: string
  message: string
  isRead: boolean
  relatedId?: string
  relatedType?: string
  createdAt: Date
}

export interface Message {
  id: string
  sender: User
  recipient: User
  jobId?: string
  bookingId?: string
  content: string
  isRead: boolean
  createdAt: Date
}

export interface Payment {
  id: string
  jobId: string
  customer: User
  worker: User
  amount: number
  method: PaymentMethod
  status: PaymentStatus
  transactionId?: string
  createdAt: Date
}

export interface Review {
  id: string
  jobId: string
  customer: User
  worker?: User
  rating: number
  comment?: string
  createdAt: Date
}
```

---

## Key Points

1. **Always check `response.ok`** before accessing data
2. **Use the custom hook** for consistent API calls
3. **Handle loading and error states** properly
4. **Refetch data after mutations** or use optimistic updates
5. **Update Redux/Context** if using state management
6. **Stop watching location** when component unmounts
7. **Validate inputs** before sending to API
8. **Show appropriate notifications** for user actions

---

## Testing API Endpoints

Quick test script for all endpoints:

```bash
# Create job
curl -X POST http://localhost:3000/api/jobs \
  -H "Content-Type: application/json" \
  -d '{"title": "Test Job", ...}'

# Get jobs
curl -X GET http://localhost:3000/api/jobs

# Get dashboard
curl -X GET http://localhost:3000/api/dashboard
```

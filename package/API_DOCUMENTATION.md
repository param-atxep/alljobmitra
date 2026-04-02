# Job Management System - API Documentation

## Overview

This document describes the complete job lifecycle APIs for ALL JOB MITRA platform. The system supports:
- Job creation and posting
- Worker matching and dispatch
- Job status tracking
- Real-time location updates
- Reviews and ratings
- Payment processing
- Messaging system
- Notification management

---

## Job APIs

### 1. Create Job
**Endpoint:** `POST /api/jobs`

**Description:** Customer creates a new job posting

**Request Body:**
```json
{
  "title": "Fix bathroom plumbing",
  "description": "Water leaking from pipe, needs urgent repair",
  "categoryId": "24c0bd59-1234-1234-1234-123456789012",
  "location": "123 Main St, Mumbai, 400001",
  "latitude": 19.0760,
  "longitude": 72.8777,
  "scheduledDate": "2024-12-20T10:00:00Z",
  "customerBudget": 500,
  "images": ["https://img1.com/img.jpg"],
  "notes": "Please call before arriving"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Job created successfully",
  "data": {
    "id": "job-id",
    "jobNumber": "JOB20241220001",
    "status": "SEARCHING",
    "price": 500,
    "createdAt": "2024-12-20T08:30:00Z"
  }
}
```

**Status Codes:** 201 (Created), 400 (Validation Error), 401 (Unauthorized)

---

### 2. Get Customer Jobs
**Endpoint:** `GET /api/jobs?status=SEARCHING&page=1&limit=10`

**Description:** Get all jobs for the authenticated customer

**Query Parameters:**
- `status` (optional): Filter by job status (SEARCHING, ASSIGNED, etc.)
- `page` (optional): Page number (default: 1)
- `limit` (optional): Results per page (default: 10)

**Response:**
```json
{
  "success": true,
  "message": "Jobs fetched successfully",
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "pages": 3
  }
}
```

---

### 3. Get Job Details
**Endpoint:** `GET /api/jobs/[id]`

**Description:** Get complete details of a specific job including worker info and history

**Response:**
```json
{
  "success": true,
  "message": "Job details fetched",
  "data": {
    "id": "job-id",
    "jobNumber": "JOB20241220001",
    "title": "Fix bathroom plumbing",
    "status": "ASSIGNED",
    "price": 500,
    "customer": { "id": "...", "name": "John", "phone": "..." },
    "worker": { "id": "...", "name": "Raj", "phone": "..." },
    "category": { "id": "...", "name": "Plumbing" },
    "history": [
      { "status": "SEARCHING", "createdAt": "...", "notes": "..." },
      { "status": "ASSIGNED", "createdAt": "...", "notes": "..." }
    ]
  }
}
```

---

## Job Matching APIs

### 4. Find Nearby Workers
**Endpoint:** `POST /api/jobs/match`

**Description:** Find available workers near job location

**Request Body:**
```json
{
  "jobId": "job-id",
  "radius": 10,
  "limit": 10
}
```

**Parameters:**
- `jobId`: The job to find workers for
- `radius`: Search radius in kilometers (default: 10)
- `limit`: Maximum workers to return (default: 10)

**Response:**
```json
{
  "success": true,
  "message": "Matched workers found",
  "data": [
    {
      "workerId": "worker-id",
      "name": "Raj Kumar",
      "specialization": "Plumbing",
      "distance": 2.5,
      "isOnline": true,
      "averageRating": 4.8,
      "totalRatings": 45,
      "yearsExperience": 5,
      "totalJobs": 150,
      "completedJobs": 148
    }
  ]
}
```

**Algorithm:**
1. Fetches all approved workers with requested service category
2. Calculates distance using Haversine formula
3. Filters by radius
4. Sorts by: online status → rating → distance
5. Returns top N workers

---

## Job Request APIs

### 5. Send Job Request to Workers
**Endpoint:** `POST /api/jobs/requests`

**Description:** Send job requests to multiple workers simultaneously

**Request Body:**
```json
{
  "jobId": "job-id",
  "workerIds": ["worker-id-1", "worker-id-2", "worker-id-3"]
}
```

**Response:**
```json
{
  "success": true,
  "message": "Job request sent to 3 workers",
  "data": {
    "jobId": "job-id",
    "requestsSent": 3
  }
}
```

**Behavior:**
- Creates JobRequest records for each worker with PENDING status
- Sends notifications to each worker
- Triggers auto-cancel timer (30 minutes)
- Updates job status to SEARCHING

---

### 6. Get Job Requests
**Endpoint:** `GET /api/jobs/requests?jobId=job-id`

**Description:** Get all requests for a job (pending, accepted, rejected)

**Response:**
```json
{
  "success": true,
  "message": "Job requests fetched",
  "data": [
    {
      "id": "request-id",
      "jobId": "job-id",
      "status": "PENDING",
      "createdAt": "2024-12-20T08:30:00Z",
      "worker": {
        "id": "worker-id",
        "name": "Raj Kumar",
        "phone": "9876543210",
        "specialization": "Plumbing",
        "yearsExperience": 5
      }
    }
  ]
}
```

---

### 7. Respond to Job Request
**Endpoint:** `PUT /api/jobs/requests/[id]`

**Description:** Worker accepts or rejects a job request

**Request Body:**
```json
{
  "status": "ACCEPTED"
}
```

**Valid Values:** "ACCEPTED", "REJECTED"

**Response:**
```json
{
  "success": true,
  "message": "Job request accepted",
  "data": {
    "jobId": "job-id",
    "status": "ASSIGNED"
  }
}
```

**Behavior on Accept:**
- Updates JobRequest status to ACCEPTED
- Updates Job status to ASSIGNED, sets workerId
- Rejects all other pending requests for this job
- Creates JobHistory record
- Sends notification to customer
- Creates audit log

**Behavior on Reject:**
- Updates JobRequest status to REJECTED
- Job remains in SEARCHING state
- Other requests can still be accepted

---

## Job Status Update APIs

### 8. Update Job Status
**Endpoint:** `PUT /api/jobs/[id]`

**Description:** Worker updates job progress status

**Request Body:**
```json
{
  "status": "IN_PROGRESS",
  "notes": "Currently working on the job"
}
```

**Valid Status Transitions:**
```
ASSIGNED → ON_THE_WAY, CANCELLED
ON_THE_WAY → IN_PROGRESS, CANCELLED
IN_PROGRESS → COMPLETED, CANCELLED
SEARCHING → CANCELLED
```

**Response:**
```json
{
  "success": true,
  "message": "Job status updated to IN_PROGRESS",
  "data": {
    "jobId": "job-id",
    "status": "IN_PROGRESS",
    "updatedAt": "2024-12-20T10:30:00Z"
  }
}
```

**Behavior:**
- Validates status transition
- Updates job status
- Creates JobHistory record with notes
- Sends notification to customer
- Updates worker stats if COMPLETED
- Creates audit log

---

## Worker Status APIs

### 9. Update Worker Status
**Endpoint:** `PUT /api/workers/status`

**Description:** Worker updates their online/offline status and location

**Request Body:**
```json
{
  "isOnline": true,
  "latitude": 19.0760,
  "longitude": 72.8777
}
```

**Response:**
```json
{
  "success": true,
  "message": "Worker status updated to online",
  "data": {
    "workerId": "worker-id",
    "isOnline": true,
    "lastActiveAt": "2024-12-20T10:30:00Z",
    "latitude": 19.0760,
    "longitude": 72.8777
  }
}
```

**Usage:**
- Called when worker opens app (online)
- Called when worker closes app (offline)
- Called periodically to update location (every 5 minutes)
- Used for real-time worker availability

---

### 10. Get Worker Status
**Endpoint:** `GET /api/workers/status`

**Description:** Get current online status and location of authenticated worker

**Response:**
```json
{
  "success": true,
  "message": "Worker status fetched",
  "data": {
    "isOnline": true,
    "lastActiveAt": "2024-12-20T10:30:00Z",
    "latitude": 19.0760,
    "longitude": 72.8777
  }
}
```

---

## Review and Rating APIs

### 11. Submit Review
**Endpoint:** `POST /api/reviews`

**Description:** Customer or worker reviews each other after job completion

**Request Body:**
```json
{
  "jobId": "job-id",
  "rating": 5,
  "comment": "Excellent work, very professional"
}
```

**Parameters:**
- `rating`: 1-5 stars
- `comment`: Optional review text (max 500 chars)

**Response:**
```json
{
  "success": true,
  "message": "Review submitted successfully",
  "data": {
    "id": "review-id",
    "jobId": "job-id",
    "rating": 5,
    "comment": "Excellent work...",
    "createdAt": "2024-12-20T12:00:00Z"
  }
}
```

**Constraints:**
- Only COMPLETED jobs can be reviewed
- Each user can review a job only once
- Can be submitted by customer (reviews worker) or worker (reviews customer)

---

### 12. Get Reviews
**Endpoint:** `GET /api/reviews?jobId=job-id` or `GET /api/reviews?workerId=worker-id`

**Description:** Get all reviews for a job or worker

**Response:**
```json
{
  "success": true,
  "message": "Reviews fetched successfully",
  "data": [
    {
      "id": "review-id",
      "jobId": "job-id",
      "rating": 5,
      "comment": "Excellent work...",
      "customer": { "name": "John", "image": "..." },
      "createdAt": "2024-12-20T12:00:00Z"
    }
  ]
}
```

---

## Payment APIs

### 13. Initiate Payment
**Endpoint:** `POST /api/payments`

**Description:** Customer initiates payment for completed job

**Request Body:**
```json
{
  "jobId": "job-id",
  "method": "ONLINE",
  "amount": 500
}
```

**Payment Methods:**
- `CASH`: Payment in cash to worker
- `ONLINE`: Digital payment (Razorpay integration)
- `WALLET`: Payment from wallet balance

**Response:**
```json
{
  "success": true,
  "message": "Payment initiated via ONLINE",
  "data": {
    "paymentId": "payment-id",
    "amount": 500,
    "method": "ONLINE",
    "status": "PENDING",
    "transactionId": "razorpay_order_123"
  }
}
```

---

### 14. Confirm Payment
**Endpoint:** `PUT /api/payments`

**Description:** Confirm payment after successful transaction (for online payments)

**Request Body:**
```json
{
  "paymentId": "payment-id",
  "status": "COMPLETED",
  "transactionId": "razorpay_paid_123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Payment completed",
  "data": {
    "paymentId": "payment-id",
    "status": "COMPLETED",
    "transactionId": "razorpay_paid_123"
  }
}
```

---

### 15. Get Payment Details
**Endpoint:** `GET /api/payments?jobId=job-id` or `GET /api/payments?paymentId=payment-id`

**Description:** Get payment information for a job

**Response:**
```json
{
  "success": true,
  "message": "Payment details fetched",
  "data": [
    {
      "id": "payment-id",
      "jobId": "job-id",
      "amount": 500,
      "method": "ONLINE",
      "status": "COMPLETED",
      "transactionId": "...",
      "createdAt": "..."
    }
  ]
}
```

---

## Messaging APIs

### 16. Send Message
**Endpoint:** `POST /api/messages`

**Description:** Send message to another user about a job or booking

**Request Body:**
```json
{
  "jobId": "job-id",
  "recipientId": "user-id",
  "content": "When can you arrive?"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": {
    "id": "message-id",
    "jobId": "job-id",
    "senderId": "your-user-id",
    "recipientId": "user-id",
    "content": "When can you arrive?",
    "isRead": false,
    "createdAt": "2024-12-20T10:30:00Z"
  }
}
```

---

### 17. Get Messages
**Endpoint:** `GET /api/messages?jobId=job-id&otherUserId=user-id&page=1&limit=20`

**Description:** Get conversation between two users for a job

**Query Parameters:**
- `jobId` or `bookingId`: Context for messages
- `otherUserId`: The other participant in conversation
- `page` (optional): Page number
- `limit` (optional): Messages per page

**Response:**
```json
{
  "success": true,
  "message": "Messages fetched successfully",
  "data": [
    {
      "id": "message-id",
      "content": "When can you arrive?",
      "sender": { "name": "John", "image": "..." },
      "recipient": { "name": "Raj", "image": "..." },
      "isRead": true,
      "createdAt": "2024-12-20T10:30:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 50,
    "pages": 3
  }
}
```

**Note:** Messages are automatically marked as read when retrieved

---

## Notification APIs

### 18. Get Notifications
**Endpoint:** `GET /api/notifications?unreadOnly=true&page=1&limit=10`

**Description:** Get user notifications

**Query Parameters:**
- `unreadOnly` (optional): Show only unread (default: false)
- `page` (optional): Page number
- `limit` (optional): Per page

**Response:**
```json
{
  "success": true,
  "message": "Notifications fetched",
  "data": [
    {
      "id": "notification-id",
      "type": "JOB_REQUEST",
      "title": "New job request: Fix bathroom plumbing",
      "message": "You have a new job request...",
      "isRead": false,
      "relatedId": "job-id",
      "relatedType": "JOB",
      "createdAt": "2024-12-20T10:30:00Z"
    }
  ],
  "unreadCount": 5,
  "pagination": { "page": 1, "limit": 10, "total": 25, "pages": 3 }
}
```

---

### 19. Mark Notification as Read
**Endpoint:** `PUT /api/notifications`

**Description:** Mark single notification or all as read

**Request Body:**
```json
{
  "notificationId": "notification-id"
}
```

Or:
```json
{
  "markAllAsRead": true
}
```

**Response:**
```json
{
  "success": true,
  "message": "Notification marked as read",
  "data": { "id": "notification-id", "isRead": true }
}
```

---

## Worker Jobs APIs

### 20. Get Worker Jobs
**Endpoint:** `GET /api/workers/jobs?tab=pending&page=1&limit=10`

**Description:** Get worker's jobs by category

**Query Parameters:**
- `tab`: "pending" (job requests) | "active" | "completed"
- `page` (optional): Page number
- `limit` (optional): Per page

**Response (tab=pending):**
```json
{
  "success": true,
  "message": "Pending job requests fetched",
  "data": [
    {
      "requestId": "request-id",
      "jobId": "job-id",
      "title": "Fix bathroom plumbing",
      "category": "Plumbing",
      "location": "123 Main St",
      "price": 500,
      "status": "PENDING",
      "customer": { "name": "John", "phone": "...", "image": "..." },
      "createdAt": "2024-12-20T08:30:00Z"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 3, "pages": 1 }
}
```

**Response (tab=active):**
```json
{
  "success": true,
  "message": "Active jobs fetched",
  "data": [
    {
      "jobId": "job-id",
      "jobNumber": "JOB20241220001",
      "title": "Fix bathroom plumbing",
      "status": "IN_PROGRESS",
      "category": "Plumbing",
      "price": 500,
      "customer": { "name": "John", "phone": "..." },
      "createdAt": "2024-12-20T08:30:00Z",
      "scheduledDate": "2024-12-20T10:00:00Z"
    }
  ]
}
```

---

### 21. Get Worker Stats
**Endpoint:** `POST /api/workers/jobs`

**Description:** Get worker dashboard statistics

**Response:**
```json
{
  "success": true,
  "message": "Worker stats fetched",
  "data": {
    "totalJobs": 150,
    "completedJobs": 148,
    "activeJobs": 1,
    "pendingRequests": 3,
    "totalEarnings": 75000,
    "averageRating": 4.8,
    "totalRatings": 45,
    "yearsExperience": 5,
    "isOnline": true
  }
}
```

---

## Customer Jobs APIs

### 22. Get Customer Jobs
**Endpoint:** `GET /api/customers/jobs?tab=active&page=1&limit=10`

**Description:** Get customer's jobs by status

**Query Parameters:**
- `tab`: "active" | "searching" | "completed"
- `page` (optional): Page number
- `limit` (optional): Per page

**Response:**
```json
{
  "success": true,
  "message": "active jobs fetched",
  "data": [
    {
      "jobId": "job-id",
      "jobNumber": "JOB20241220001",
      "title": "Fix bathroom plumbing",
      "status": "IN_PROGRESS",
      "category": "Plumbing",
      "location": "123 Main St",
      "price": 500,
      "worker": {
        "id": "worker-id",
        "name": "Raj Kumar",
        "specialization": "Plumbing"
      },
      "paymentStatus": "PENDING",
      "createdAt": "2024-12-20T08:30:00Z"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 5, "pages": 1 }
}
```

---

### 23. Get Customer Stats
**Endpoint:** `POST /api/customers/jobs`

**Description:** Get customer dashboard statistics

**Response:**
```json
{
  "success": true,
  "message": "Customer stats fetched",
  "data": {
    "totalJobs": 25,
    "completedJobs": 20,
    "activeJobs": 3,
    "searchingJobs": 2,
    "totalSpent": 12500,
    "recentJobs": [
      {
        "jobId": "...",
        "title": "Fix bathroom...",
        "status": "COMPLETED",
        "category": "Plumbing",
        "worker": "Raj Kumar",
        "createdAt": "2024-12-15T08:30:00Z"
      }
    ]
  }
}
```

---

## Dashboard API

### 24. Get Dashboard Data
**Endpoint:** `GET /api/dashboard`

**Description:** Get complete dashboard data based on user role

**Response (Customer):**
```json
{
  "success": true,
  "message": "Dashboard data fetched",
  "data": {
    "userRole": "CUSTOMER",
    "userName": "John Doe",
    "customer": {
      "totalJobs": 25,
      "activeJobs": 3,
      "completedJobs": 20,
      "searchingJobs": 2,
      "totalSpent": 12500,
      "unreadNotifications": 2,
      "recentJobs": [...]
    }
  }
}
```

**Response (Worker):**
```json
{
  "success": true,
  "message": "Dashboard data fetched",
  "data": {
    "userRole": "WORKER",
    "userName": "Raj Kumar",
    "worker": {
      "totalJobs": 150,
      "activeJobs": 1,
      "completedJobs": 148,
      "pendingRequests": 3,
      "totalEarnings": 75000,
      "averageRating": 4.8,
      "totalRatings": 45,
      "isOnline": true
    }
  }
}
```

**Response (Admin):**
```json
{
  "success": true,
  "message": "Dashboard data fetched",
  "data": {
    "userRole": "ADMIN",
    "admin": {
      "totalUsers": 500,
      "totalWorkers": 150,
      "totalCustomers": 350,
      "totalJobs": 1200,
      "completedJobs": 1050,
      "totalRevenue": 1250000,
      "pendingWorkerApprovals": 15
    }
  }
}
```

---

## Error Handling

All endpoints return standardized error responses:

```json
{
  "success": false,
  "message": "Error description",
  "status": 400
}
```

**Common Status Codes:**
- `200`: Success
- `201`: Created
- `400`: Validation Error
- `401`: Unauthorized (not logged in)
- `403`: Forbidden (not allowed)
- `404`: Not Found
- `500`: Server Error

---

## Job Lifecycle Flow

```
1. Customer creates job (POST /api/jobs)
   ↓
2. Customer triggers matching (POST /api/jobs/match)
   ↓
3. Customer sends requests to workers (POST /api/jobs/requests)
   ↓
4. Workers receive job requests
   ↓
5. Worker accepts request (PUT /api/jobs/requests/[id])
   ├─ Job status: SEARCHING → ASSIGNED
   └─ Other requests rejected automatically
   ↓
6. Worker updates location (PUT /api/workers/status)
   ↓
7. Worker accepts to go (PUT /api/jobs/[id], status=ON_THE_WAY)
   ↓
8. Worker arrives and starts work (PUT /api/jobs/[id], status=IN_PROGRESS)
   ↓
9. Worker completes work (PUT /api/jobs/[id], status=COMPLETED)
   ↓
10. Customer and worker exchange reviews (POST /api/reviews)
    ↓
11. Customer pays (POST /api/payments)
    ↓
12. Payment confirmed (PUT /api/payments)
```

---

## Authentication

All endpoints require:
- Valid JWT token in session (NextAuth.js)
- User to be logged in
- Proper role permissions

Token is automatically managed by NextAuth.js middleware.

---

## Rate Limiting

Recommended rate limits per endpoint:
- Job creation: 100 per day per user
- Message sending: 1000 per day per user
- Status updates: 500 per day per user
- Other endpoints: 1000 per hour per user

---

## Performance Optimization

Key indexes in database:
- `Job(latitude, longitude)`: For geo-queries
- `Job(status)`: For filtering by status
- `WorkerStatus(isOnline)`: For availability
- `JobRequest(status)`: For pending requests
- `Message(jobId, senderId, recipientId)`: For conversation queries

---

## Future Enhancements

1. **Real-time Updates (Socket.io)**
   - Live job request notifications
   - Real-time location tracking
   - Live chat updates
   - Status change notifications

2. **Payment Integration**
   - Razorpay API integration
   - Wallet system
   - Refund processing

3. **Admin APIs**
   - User management
   - Dispute resolution
   - Analytics/reporting
   - Worker approval workflow

4. **Advanced Features**
   - Job scheduling
   - Recurring jobs
   - Group bookings
   - Worker verification

---

## Testing with Postman

Import the endpoints into Postman:
1. Use `Authorization` tab with Bearer token from login
2. Set headers: `Content-Type: application/json`
3. Test each endpoint with sample data from above

All endpoints follow RESTful conventions and return JSON responses.

# API Quick Reference Card

## Base URL
```
http://localhost:3000/api
https://alljobmitra.com/api (production)
```

## Authentication
All endpoints require JWT token via NextAuth.js (except public endpoints)
```
Authorization: Bearer <token>
```

---

## JOBS

### Create Job
```
POST /jobs
{
  "title": "string",
  "description": "string (opt)",
  "categoryId": "uuid",
  "location": "string",
  "latitude": number,
  "longitude": number,
  "scheduledDate": "ISO string",
  "customerBudget": number (opt)
}
→ 201 { id, jobNumber, status }
```

### Get Jobs
```
GET /jobs?status=SEARCHING&page=1&limit=10
→ 200 { data: Job[], pagination }
```

### Get Job Details
```
GET /jobs/[id]
→ 200 { job with worker, category, history }
```

### Update Job Status
```
PUT /jobs/[id]
{
  "status": "ON_THE_WAY|IN_PROGRESS|COMPLETED|CANCELLED",
  "notes": "string (opt)"
}
→ 200 { jobId, status }
```

---

## MATCHING

### Find Nearby Workers
```
POST /jobs/match
{
  "jobId": "uuid",
  "radius": 10,
  "limit": 10
}
→ 200 { data: Worker[] }
```

Workers returned with distance, rating, availability

---

## JOB REQUESTS

### Send Request to Workers
```
POST /jobs/requests
{
  "jobId": "uuid",
  "workerIds": ["uuid", "uuid", ...]
}
→ 201 { jobId, requestsSent: number }
```

### Get Job Requests
```
GET /jobs/requests?jobId=uuid
→ 200 { data: JobRequest[] }
```

### Worker Responds
```
PUT /jobs/requests/[id]
{
  "status": "ACCEPTED|REJECTED"
}
→ 200 { jobId, status }
```

On ACCEPTED: Job assigned, others rejected, customer notified

---

## WORKER STATUS

### Update Status & Location
```
PUT /workers/status
{
  "isOnline": boolean,
  "latitude": number (opt),
  "longitude": number (opt)
}
→ 200 { isOnline, lastActiveAt, lat, lng }
```

### Get Status
```
GET /workers/status
→ 200 { isOnline, lastActiveAt, latitude, longitude }
```

---

## REVIEWS

### Submit Review
```
POST /reviews
{
  "jobId": "uuid",
  "rating": 1-5,
  "comment": "string (max 500 chars, opt)"
}
→ 201 { review }
```

Can be submitted by customer (reviews worker) or worker (reviews customer)

### Get Reviews
```
GET /reviews?jobId=uuid
GET /reviews?workerId=uuid
→ 200 { data: Review[] }
```

---

## PAYMENTS

### Initiate Payment
```
POST /payments
{
  "jobId": "uuid",
  "method": "CASH|ONLINE|WALLET",
  "amount": number
}
→ 201 { paymentId, transactionId }
```

### Confirm Payment
```
PUT /payments
{
  "paymentId": "uuid",
  "status": "COMPLETED|FAILED",
  "transactionId": "string (opt)"
}
→ 200 { paymentId, status }
```

### Get Payments
```
GET /payments?jobId=uuid
GET /payments?paymentId=uuid
→ 200 { data: Payment[] }
```

---

## MESSAGES

### Send Message
```
POST /messages
{
  "jobId": "uuid (opt)",
  "bookingId": "uuid (opt)",
  "recipientId": "uuid",
  "content": "string"
}
→ 201 { message }
```

### Get Conversation
```
GET /messages?jobId=uuid&otherUserId=uuid&page=1&limit=20
→ 200 { data: Message[], pagination }
```

Messages auto-marked as read when fetched

---

## NOTIFICATIONS

### Get Notifications
```
GET /notifications?unreadOnly=true&page=1&limit=10
→ 200 { data: Notification[], unreadCount }
```

### Mark as Read
```
PUT /notifications
{
  "notificationId": "uuid"
}
OR
{
  "markAllAsRead": true
}
→ 200 { notification | { updatedCount: number } }
```

---

## WORKER DASHBOARD

### Get Worker's Jobs
```
GET /workers/jobs?tab=pending|active|completed&page=1&limit=10
→ 200 { data: Job[]|JobRequest[], pagination }
```

### Get Worker Stats
```
POST /workers/jobs
→ 200 { 
  totalJobs,
  completedJobs,
  activeJobs,
  pendingRequests,
  totalEarnings,
  averageRating,
  isOnline
}
```

---

## CUSTOMER DASHBOARD

### Get Customer's Jobs
```
GET /customers/jobs?tab=active|searching|completed&page=1&limit=10
→ 200 { data: Job[], pagination }
```

### Get Customer Stats
```
POST /customers/jobs
→ 200 { 
  totalJobs,
  completedJobs,
  activeJobs,
  searchingJobs,
  totalSpent,
  recentJobs: Job[]
}
```

---

## MASTER DASHBOARD

### Get Dashboard Data
```
GET /dashboard
→ 200 { 
  userRole,
  userName,
  customer: { ... } | worker: { ... } | admin: { ... }
}
```

---

## STATUS CODES

| Code | Meaning |
|------|---------|
| 200 | Success (GET/PUT) |
| 201 | Created (POST) |
| 400 | Validation error |
| 401 | Not authenticated |
| 403 | Not authorized |
| 404 | Not found |
| 500 | Server error |

---

## JOB STATUS FLOW

```
SEARCHING
    ↓ (Worker accepts)
ASSIGNED
    ↓ (Worker leaves for job)
ON_THE_WAY
    ↓ (Worker arrives & starts)
IN_PROGRESS
    ↓ (Work done)
COMPLETED
    ↓ (Customer pays)
CLOSED

At any point → CANCELLED
```

---

## JOB REQUEST STATUS

```
PENDING (Awaiting worker response)
├→ ACCEPTED (Worker accepted)
└→ REJECTED (Worker rejected)
```

---

## PAYMENT STATUS

```
PENDING (Awaiting confirmation)
├→ COMPLETED (Successfully paid)
├→ FAILED (Payment failed)
└→ REFUNDED (Money returned)
```

---

## NOTIFICATION TYPES

- `JOB_REQUEST` - New job offer received
- `JOB_UPDATE` - Job status changed
- `PAYMENT` - Payment received/processed
- `MESSAGE` - New message received
- `REVIEW` - New review submitted

---

## ERROR RESPONSE FORMAT

```json
{
  "success": false,
  "message": "Error description"
}
```

---

## REQUIRED HEADERS

```
Content-Type: application/json
Authorization: Bearer <token>  (except login/signup)
```

---

## PAGINATION DEFAULTS

- **Page**: 1
- **Limit**: 10 items per page
- **Response includes**: total, pages

---

## SORTING

List endpoints sorted by: `createdAt DESC` (newest first)

---

## FILTERING

Available query params:
- `status`: Job/Request status
- `page`: Page number
- `limit`: Items per page
- `unreadOnly`: For notifications
- `tab`: For dashboard views

---

## RATE LIMITS (RECOMMENDED)

- Job creation: 100/day per user
- Messages: 1000/day per user
- Status updates: 500/day per user
- Other endpoints: 1000/hour per user

---

## USEFUL PATTERNS

### Get all pending requests for a job
```
GET /jobs/requests?jobId=xyz
```

### Get worker's current stats
```
POST /workers/jobs
```

### Get customer's active jobs
```
GET /customers/jobs?tab=active
```

### Check worker online status
```
GET /workers/status
```

### Get unread notifications count
```
GET /notifications?unreadOnly=true&limit=1
→ unreadCount field
```

---

## DEBUGGING

### Test Connection
```bash
curl http://localhost:3000/api/jobs -H "Authorization: Bearer <token>"
```

### View Logs
```bash
vercel logs <deployment-url>
```

### Database Inspection
```bash
npm run db:studio
```

---

## PRODUCTION CHECKLIST

- [ ] All env variables set
- [ ] Database migrated (npm run db:push)
- [ ] HTTPS enabled
- [ ] CORS configured
- [ ] Rate limiting enabled
- [ ] Logging active
- [ ] Monitoring setup
- [ ] Backups scheduled
- [ ] Error tracking (Sentry)
- [ ] Load testing passed

---

## QUICK START

1. **Create Job**
   ```
   POST /jobs with job details
   ```

2. **Find Workers**
   ```
   POST /jobs/match with jobId
   ```

3. **Send Requests**
   ```
   POST /jobs/requests with workerIds
   ```

4. **Worker Accepts**
   ```
   PUT /jobs/requests/[id] with ACCEPTED
   ```

5. **Update Status**
   ```
   PUT /jobs/[id] as work progresses
   ```

6. **Complete & Review**
   ```
   PUT /jobs/[id] with COMPLETED
   POST /reviews with rating
   ```

7. **Process Payment**
   ```
   POST /payments with method & amount
   ```

---

**Version:** 1.0  
**Last Updated:** December 2024  
**Print-friendly:** Yes (A4)

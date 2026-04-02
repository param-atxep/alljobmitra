# ALL JOB MITRA - Complete Project Structure

## 📁 Directory Overview

```
pixelize-nextjs-main/
├── package/                               # Main app directory
│   ├── src/
│   │   ├── app/                          # Next.js App Router
│   │   │   ├── api/                      # REST API routes
│   │   │   │   ├── auth/
│   │   │   │   │   ├── signup/route.ts
│   │   │   │   │   ├── role/route.ts
│   │   │   │   │   ├── otp/
│   │   │   │   │   │   ├── send/route.ts
│   │   │   │   │   │   └── verify/route.ts
│   │   │   │   │   └── [...nextauth]/
│   │   │   │   ├── profile/
│   │   │   │   │   ├── customer/route.ts
│   │   │   │   │   └── worker/route.ts
│   │   │   │   ├── services/route.ts
│   │   │   │   ├── workers/
│   │   │   │   │   └── nearby/route.ts
│   │   │   │   └── bookings/route.ts
│   │   │   ├── auth/                     # Auth pages
│   │   │   │   ├── login/page.tsx
│   │   │   │   ├── signup/page.tsx
│   │   │   │   └── role-selection/page.tsx
│   │   │   ├── onboarding/
│   │   │   │   ├── customer/page.tsx
│   │   │   │   └── worker/page.tsx
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── waiting-approval/page.tsx
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── globals.css
│   │   │   └── components/               # Shared components
│   │   │       ├── Home/
│   │   │       ├── Layout/
│   │   │       ├── ContactForm/
│   │   │       └── Skeleton/
│   │   ├── lib/                          # Utilities & helpers
│   │   │   ├── types.ts                  # Type definitions
│   │   │   ├── validation.ts             # Zod schemas
│   │   │   ├── db.ts                     # Prisma client
│   │   │   └── utils.ts                  # Helper functions
│   │   ├── config/
│   │   │   └── constants.ts              # App constants
│   │   ├── hooks/
│   │   │   └── useApi.ts                 # Custom API hooks
│   │   ├── types/
│   │   │   └── next-auth.d.ts            # NextAuth type definitions
│   │   ├── auth.ts                       # NextAuth handler
│   │   ├── auth.config.ts                # NextAuth configuration
│   │   └── middleware.ts                 # Route protection middleware
│   ├── prisma/
│   │   ├── schema.prisma                 # Database schema
│   │   └── seed.ts                       # Database seeding
│   ├── public/
│   │   └── images/                       # Image assets
│   ├── .env.local                        # Environment variables
│   ├── package.json                      # Project dependencies
│   ├── typescript.json
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   └── BACKEND_SETUP.md                  # Setup guide

```

## 🏗️ Architecture Layers

### 1. **API Layer** (`/api/auth`, `/api/profile`, etc.)
- REST endpoints
- Request validation
- Database operations
- Error handling
- Response formatting

### 2. **Business Logic Layer**
- Service categories management
- Worker KYC processing
- Booking management
- Location-based queries
- Rating system

### 3. **Data Layer** (Prisma + PostgreSQL)
- User accounts
- Profiles
- Bookings
- Ratings
- Audit logs

### 4. **Authentication Layer** (NextAuth)
- Credentials auth
- OAuth (Google, GitHub)
- Session management
- Role-based access

### 5. **UI Layer** (Next.js Components)
- Authentication pages
- Onboarding flows
- Dashboard
- Forms with validation

## 📊 Database Schema

### Core Models:
1. **User** - User accounts with role
2. **Account** - OAuth provider accounts
3. **Session** - Session management
4. **CustomerProfile** - Customer details
5. **WorkerProfile** - Worker KYC data
6. **ServiceCategory** - Service classifications
7. **Booking** - Job bookings
8. **Rating** - Reviews and ratings
9. **Message** - Booking messages
10. **OTP** - OTP verification
11. **Notification** - User notifications
12. **AuditLog** - Activity tracking

## 🔄 User Flows

### Customer Flow:
```
Landing Page
    ↓
Signup (email/password or OAuth)
    ↓
Role Selection (Choose "I'm Hiring")
    ↓
Customer Onboarding (Address, etc.)
    ↓
Dashboard (Browse workers, Post jobs)
    ↓
Create Booking → Find Workers → Review & Rate
```

### Worker Flow:
```
Landing Page
    ↓
Signup (email/password or OAuth)
    ↓
Role Selection (Choose "I'm Looking for Work")
    ↓
Worker Onboarding (KYC - Aadhaar, PAN, Skills)
    ↓
Waiting Approval (Admin reviews KYC)
    ↓
Dashboard (Browse jobs, Accept bookings)
    ↓
Complete Work → Get Paid → Collected Ratings
```

## 🔐 Authentication Flow

```
User Visits App
    ↓
Check Session (middleware.ts)
    ↓
If No Session → Redirect to /auth/login
    ↓
User Enters Credentials
    ↓
SignIn with NextAuth
    ↓
Validate Against Database
    ↓
Create JWT Session
    ↓
Redirect Based on Role
    ↓
User Sees Dashboard
```

## 🌐 API Endpoints

### Auth Endpoints:
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/login` - Login via credentials (NextAuth)
- `POST /api/auth/role` - Select user role
- `POST /api/auth/otp/send` - Send OTP to phone
- `POST /api/auth/otp/verify` - Verify OTP code

### Profile Endpoints:
- `POST /api/profile/customer` - Create/Update customer profile
- `GET /api/profile/customer` - Get customer profile
- `POST /api/profile/worker` - Create/Update worker profile (KYC)
- `GET /api/profile/worker` - Get worker profile

### Service Endpoints:
- `GET /api/services` - Get all service categories
- `POST /api/services` - Create service category (admin)

### Worker Endpoints:
- `GET /api/workers/nearby` - Get nearby workers with pagination

### Booking Endpoints:
- `POST /api/bookings` - Create new booking
- `GET /api/bookings` - Get user's bookings with filtering

## 🛡️ Security Implementation

### 1. Authentication
- ✅ Bcrypt password hashing (10 rounds)
- ✅ JWT session tokens
- ✅ OAuth 2.0 support
- ✅ Session expiry (30 days)

### 2. Validation
- ✅ Zod schema validation
- ✅ Phone number format validation
- ✅ Aadhaar number validation (12 digits)
- ✅ PAN number validation (format)
- ✅ Pincode validation (6 digits)

### 3. Authorization
- ✅ Role-based access control (RBAC)
- ✅ Middleware route protection
- ✅ User-specific data isolation
- ✅ Worker approval gate

### 4. Fraud Prevention
- ✅ Duplicate Aadhaar/PAN checking
- ✅ OTP rate limiting (5 attempts)
- ✅ Audit logging
- ✅ Worker ban mechanism

## 📈 Scalability Features

1. **Database Indexing**
   - Indexes on frequently queried fields
   - Composite indexes for complex queries
   - Email and phone unique constraints

2. **Query Optimization**
   - Pagination for large datasets
   - Distance-based filtering (GeoDist)
   - Selective field selection

3. **Performance**
   - Server-side session caching
   - Database connection pooling
   - API response caching ready

4. **Code Organization**
   - Modular utility functions
   - Reusable API hooks
   - Service-oriented architecture

## 🚀 Deployment Ready

### Environment Separation:
- Development: SQLite or local PostgreSQL
- Production: Cloud PostgreSQL
- Staging: Replica of production

### Security for Production:
- ✅ Strong NEXTAUTH_SECRET
- ✅ HTTPS only
- ✅ Secure cookies
- ✅ Rate limiting
- ✅ Input sanitization
- ✅ SQL injection prevention (Prisma)
- ✅ XSS protection

### Monitoring:
- Audit logs for all actions
- Error tracking ready
- Performance metrics ready
- Database backups ready

## 📚 Key Technologies

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React 19 | UI rendering |
| Backend | Next.js 15 | Full-stack framework |
| Language | TypeScript | Type safety |
| Database | PostgreSQL | Data storage |
| ORM | Prisma | Database queries |
| Auth | NextAuth.js 5 | Authentication |
| Validation | Zod | Input validation |
| Forms | React Hook Form | Form handling |
| Styling | Tailwind CSS | UI styling |
| HTTP | Axios | API calls |

## 🎯 Next Development Priorities

1. ✅ Backend infrastructure complete
2. 📋 Add email notifications (NodeMailer)
3. 📋 Implement file uploads (Cloudinary)
4. 📋 Setup SMS OTP (Twilio)
5. 📋 Admin dashboard for approvals
6. 📋 Payment integration (Razorpay)
7. 📋 Real-time chat (Socket.io)
8. 📋 Analytics dashboard
9. 📋 Mobile app (React Native)
10. 📋 WhatsApp integration

## 📞 Support & Contact

- **Email**: support@alljobmitra.com
- **Phone**: +91 9423393167
- **Location**: Gujarat Colony, Pune, Maharashtra, India

---

**Built by Param Shelke © 2024**

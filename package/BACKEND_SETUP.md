# ALL JOB MITRA - Production Backend Setup Guide

## 🏗️ Architecture Overview

This is a production-grade, scalable full-stack application built with:

- **Next.js 15** (App Router) - React framework
- **TypeScript** - Type safety
- **NextAuth.js** - Authentication
- **Prisma ORM** - Database ORM
- **PostgreSQL** - Database
- **Zod** - Input validation
- **React Hook Form** - Form handling
- **Tailwind CSS** - Styling
- **Axios** - HTTP client

## 📋 Prerequisites

- Node.js 18+ and npm/yarn
- PostgreSQL 12+
- Git

## 🚀 Quick Start

### 1. Setup Environment Variables

Create `.env.local` in the `/package` directory:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/alljobmitra"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-super-secret-key-change-in-production"

# OAuth Providers
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"

# File Upload (Cloudinary - optional)
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"

# OTP Service (Twilio - optional)
TWILIO_ACCOUNT_SID="your-twilio-account-sid"
TWILIO_AUTH_TOKEN="your-twilio-auth-token"
TWILIO_PHONE_NUMBER="+91XXXXXXXXXX"

NODE_ENV="development"
```

### 2. Install Dependencies

```bash
cd package
npm install
```

### 3. Setup Database

```bash
# Create PostgreSQL database
createdb alljobmitra

# Run Prisma migrations
npm run db:push

# (Optional) Open Prisma Studio
npm run db:studio
```

### 4. Seed Initial Data (Optional)

Create `/package/prisma/seed.ts`:

```typescript
import { prisma } from "@/lib/db";

async function main() {
  // Create service categories
  const categories = [
    { name: "Plumbing", slug: "plumbing" },
    { name: "Electrician", slug: "electrician" },
    { name: "Carpenter", slug: "carpenter" },
    { name: "Painter", slug: "painter" },
    // ... more categories
  ];

  for (const category of categories) {
    await prisma.serviceCategory.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  }

  console.log("Seed completed");
}

main();
```

Then run:
```bash
npx tsx prisma/seed.ts
```

### 5. Run Development Server

```bash
npm run dev
```

Visit http://localhost:3000

## 📚 API Documentation

### Authentication Endpoints

#### Signup
```http
POST /api/auth/signup
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

#### Login
```http
POST /api/auth/login
(Handled via NextAuth)
```

#### Select Role
```http
POST /api/auth/role
Authorization: Bearer <session_token>
Content-Type: application/json

{
  "role": "WORKER" | "CUSTOMER"
}
```

### OTP Endpoints

#### Send OTP
```http
POST /api/auth/otp/send
Content-Type: application/json

{
  "phone": "919876543210"
}
```

#### Verify OTP
```http
POST /api/auth/otp/verify
Content-Type: application/json

{
  "phone": "919876543210",
  "code": "123456"
}
```

### Profile Endpoints

#### Create/Update Customer Profile
```http
POST /api/profile/customer
Authorization: Bearer <session_token>
Content-Type: application/json

{
  "name": "John Doe",
  "phone": "919876543210",
  "address": "123 Main St",
  "city": "Pune",
  "state": "Maharashtra",
  "pincode": "411001",
  "latitude": 18.5204,
  "longitude": 73.8567
}
```

#### Get Customer Profile
```http
GET /api/profile/customer
Authorization: Bearer <session_token>
```

#### Create/Update Worker Profile (KYC)
```http
POST /api/profile/worker
Authorization: Bearer <session_token>
Content-Type: application/json

{
  "name": "John Doe",
  "phone": "919876543210",
  "aadhaarNumber": "123456789012",
  "panNumber": "ABCDE1234F",
  "aadhaarImage": "https://cloudinary.url/aadhaar.jpg",
  "panImage": "https://cloudinary.url/pan.jpg",
  "address": "123 Main St",
  "city": "Pune",
  "state": "Maharashtra",
  "pincode": "411001",
  "referencePhone": "919876543210",
  "skills": ["Plumbing", "Painting"],
  "experience": "5 years",
  "hourlyRate": 500
}
```

#### Get Worker Profile
```http
GET /api/profile/worker
Authorization: Bearer <session_token>
```

### Services Endpoint

#### Get All Categories
```http
GET /api/services
```

### Workers Endpoint

#### Get Nearby Workers
```http
GET /api/workers/nearby?lat=18.5204&lng=73.8567&radius=10&page=1&limit=10
```

### Bookings Endpoint

#### Create Booking
```http
POST /api/bookings
Authorization: Bearer <session_token>
Content-Type: application/json

{
  "title": "Plumbing Repair",
  "description": "My kitchen sink is broken",
  "categoryId": "category-id",
  "location": "123 Main St, Pune",
  "latitude": 18.5204,
  "longitude": 73.8567,
  "scheduledDate": "2024-04-15T10:00:00Z",
  "budget": 1000,
  "notes": "Please come after 6 PM"
}
```

#### Get Bookings
```http
GET /api/bookings?page=1&limit=10&status=PENDING
Authorization: Bearer <session_token>
```

## 🔐 Authentication Flow

### For Customers:
1. Sign up → Role selection (CUSTOMER) → Fill customer profile → Dashboard

### For Workers:
1. Sign up → Role selection (WORKER) → KYC form → Admin approval → Dashboard

## 📊 Database Schema

### Key Tables:
- `User` - User accounts
- `CustomerProfile` - Customer information
- `WorkerProfile` - Worker KYC and profile
- `ServiceCategory` - Service categories
- `Booking` - Job bookings
- `Rating` - Reviews and ratings
- `OTP` - OTP verification
- `AuditLog` - Audit trail
- `Notification` - User notifications

## 🛡️ Security Features

- ✅ Bcrypt password hashing
- ✅ JWT-based sessions
- ✅ OAuth 2.0 (Google, GitHub)
- ✅ Zod input validation
- ✅ CSRF protection
- ✅ Rate limiting ready
- ✅ Aadhaar/PAN duplicate prevention
- ✅ KYC approval workflow
- ✅ Audit logging

## 🚀 Production Deployment

### Environment Setup for Production:

1. Change `NODE_ENV` to `production`
2. Use strong `NEXTAUTH_SECRET` (generate with: `openssl rand -hex 32`)
3. Setup PostgreSQL on cloud (AWS RDS, Railway, Neon, etc.)
4. Configure OAuth providers in Google/GitHub console
5. Setup file upload (Cloudinary or AWS S3)
6. Setup SMS (Twilio or Firebase)

### Deploy to Vercel:

```bash
npm install -g vercel
vercel login
vercel env add
vercel deploy
```

## 📝 Development Commands

```bash
# Development server
npm run dev

# Build
npm run build

# Production server
npm run start

# Lint
npm run lint

# Prisma commands
npm run db:push          # Push schema changes
npm run db:studio       # Open Prisma Studio
npm run db:generate     # Generate Prisma client
```

## 🐛 Troubleshooting

### Database Connection Error
```bash
# Check DATABASE_URL
# Make sure PostgreSQL is running
# Test connection: psql -c "select version();"
```

### NextAuth Session Issues
```bash
# Regenerate NEXTAUTH_SECRET
openssl rand -hex 32

# Clear browser cookies and try again
```

### Prisma Errors
```bash
# Regenerate Prisma client
npm run db:generate

# Reset database (careful!)
npx prisma db:push --force-reset
```

## 📞 API Rate Limiting (To Implement)

Add rate limiting middleware to `middleware.ts`:

```typescript
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "1 h"),
});
```

## 🎯 Next Steps

1. ✅ Setup all environments
2. ✅ Seed initial data
3. ✅ Test authentication flow
4. ✅ Implement file uploads
5. ✅ Setup OTP service
6. ✅ Add email notifications
7. ✅ Implement admin dashboard
8. ✅ Add payment integration
9. ✅ Setup analytics
10. ✅ Deploy to production

## 📄 License

ALL JOB MITRA © 2024. Built by Param Shelke.

## 🤝 Support

Email: support@alljobmitra.com
Phone: +91 9423393167

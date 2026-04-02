# Deployment & Migration Checklist

## Pre-Deployment

### 1. Database Setup

#### Push Schema to Database
```bash
# Ensure you have PostgreSQL running and .env.local configured
npm run db:push

# Generate Prisma Client
npm run db:generate

# (Optional) View database in Prisma Studio
npm run db:studio
```

#### Database Verification
After migration, verify tables were created:
```bash
# Connect to PostgreSQL
psql -U postgres -d all_job_mitra -c "\dt"

# Should show all tables:
# - users
# - user_accounts
# - sessions
# - customer_profiles
# - worker_profiles, worker_status
# - service_categories, service_pricings
# - jobs, job_requests, job_history
# - payments
# - messages
# - reviews, ratings
# - notifications
# - audit_logs
```

### 2. Environment Variables

Ensure `.env.local` has all required variables:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/all_job_mitra"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<generate-random-secret>"

# OAuth Providers
GOOGLE_ID="<your-google-client-id>"
GOOGLE_SECRET="<your-google-client-secret>"
GITHUB_ID="<your-github-client-id>"
GITHUB_SECRET="<your-github-client-secret>"

# OTP Service (Twilio/Firebase)
TWILIO_ACCOUNT_SID="<optional>"
TWILIO_AUTH_TOKEN="<optional>"
TWILIO_PHONE_NUMBER="<optional>"

# File Upload
CLOUDINARY_CLOUD_NAME="<optional>"
CLOUDINARY_API_KEY="<optional>"
CLOUDINARY_API_SECRET="<optional>"

# Payments (Razorpay)
NEXT_PUBLIC_RAZORPAY_KEY="<optional>"
RAZORPAY_SECRET="<optional>"

# Maps (Google)
NEXT_PUBLIC_GOOGLE_MAPS_KEY="<optional>"
```

### 3. Dependencies Verification

Ensure all packages are installed:
```bash
npm install

# Verify critical packages
npm list prisma next-auth zod
```

---

## Development Testing

### 1. Local Development Server

```bash
# Start development server
npm run dev

# Should output:
# > next dev
# ▲ Next.js 15.0.0
# - Local: http://localhost:3000
```

### 2. Test Database Connectivity

Create a test file `tests/db-connection.test.ts`:

```typescript
import { prisma } from '@/lib/db'

async function testConnection() {
  try {
    await prisma.$queryRaw`SELECT 1`
    console.log('✅ Database connection successful')

    const userCount = await prisma.user.count()
    console.log(`✅ User table accessible (${userCount} records)`)

    const jobCount = await prisma.job.count()
    console.log(`✅ Job table accessible (${jobCount} records)`)

    await prisma.$disconnect()
  } catch (error) {
    console.error('❌ Database connection failed:', error)
    process.exit(1)
  }
}

testConnection()
```

Run with:
```bash
npx ts-node tests/db-connection.test.ts
```

### 3. Test API Endpoints

Create Postman collection or run curl tests:

```bash
# Test authentication
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","name":"Test User"}'

# Test job creation
curl -X POST http://localhost:3000/api/jobs \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "title":"Test Job",
    "categoryId":"<cat-id>",
    "location":"Mumbai",
    "latitude":19.0760,
    "longitude":72.8777,
    "scheduledDate":"2024-12-25T10:00:00Z"
  }'

# Test job matching
curl -X POST http://localhost:3000/api/jobs/match \
  -H "Content-Type: application/json" \
  -d '{"jobId":"<job-id>","radius":10}'
```

### 4. Test Data Seeding

Create seed script `prisma/seed.ts`:

```typescript
import { prisma } from '@/lib/db'
import bcrypt from 'bcryptjs'

async function seed() {
  console.log('🌱 Starting database seed...')

  // Create test user (customer)
  const hashedPassword = await bcrypt.hash('Test123!', 10)
  const customer = await prisma.user.upsert({
    where: { email: 'customer@test.com' },
    update: {},
    create: {
      email: 'customer@test.com',
      name: 'Test Customer',
      password: hashedPassword,
      role: 'CUSTOMER',
      isEmailVerified: true,
    },
  })

  // Create customer profile
  await prisma.customerProfile.upsert({
    where: { userId: customer.id },
    update: {},
    create: {
      userId: customer.id,
      address: '123 Main St, Mumbai, 400001',
      city: 'Mumbai',
      latitude: 19.0760,
      longitude: 72.8777,
    },
  })

  // Create test worker
  const worker = await prisma.user.upsert({
    where: { email: 'worker@test.com' },
    update: {},
    create: {
      email: 'worker@test.com',
      name: 'Test Worker',
      password: hashedPassword,
      role: 'WORKER',
      isEmailVerified: true,
      phone: '9876543210',
    },
  })

  // Create worker profile
  const workerProfile = await prisma.workerProfile.upsert({
    where: { userId: worker.id },
    update: {},
    create: {
      userId: worker.id,
      specialization: 'Plumbing',
      bio: 'Experienced plumber with 5 years experience',
      yearsExperience: 5,
      latitude: 19.0760,
      longitude: 72.8777,
      aadharNumber: '1234567890123456',
      panNumber: 'ABCDE1234F',
      isApproved: true,
      approvedAt: new Date(),
      services: {
        connect: [{ id: '<plumbing-category-id>' }],
      },
    },
  })

  // Create worker status
  await prisma.workerStatus.upsert({
    where: { workerId: workerProfile.id },
    update: {},
    create: {
      workerId: workerProfile.id,
      isOnline: true,
      latitude: 19.0760,
      longitude: 72.8777,
    },
  })

  // Create test job
  const job = await prisma.job.create({
    data: {
      jobNumber: 'JOB2024000001',
      customerId: customer.id,
      categoryId: '<plumbing-category-id>',
      title: 'Fix bathroom plumbing',
      description: 'Water leaking from pipe',
      location: '123 Main St, Mumbai, 400001',
      latitude: 19.0760,
      longitude: 72.8777,
      scheduledDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      price: 500,
      status: 'SEARCHING',
    },
  })

  console.log('✅ Seed completed')
  console.log('Test credentials:')
  console.log('  Customer: customer@test.com / Test123!')
  console.log('  Worker: worker@test.com / Test123!')
}

seed()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
```

Run seed:
```bash
npx prisma db seed
```

---

## Staging Deployment

### 1. Production Build

```bash
# Build for production
npm run build

# Test build locally
npm start
```

### 2. Environment Setup for Staging

Create `.env.production`:
```env
# Use staging database
DATABASE_URL="postgresql://user:password@staging-db.example.com:5432/all_job_mitra"

# Use staging NextAuth URL
NEXTAUTH_URL="https://staging.alljobmitra.com"

# Generate new secret for production
NEXTAUTH_SECRET="<generate-new-random-secret>"

# Use staging OAuth credentials
GOOGLE_ID="<staging-google-id>"
GOOGLE_SECRET="<staging-google-secret>"

# Use staging payment keys
NEXT_PUBLIC_RAZORPAY_KEY="<staging-razorpay-key>"
RAZORPAY_SECRET="<staging-razorpay-secret>"
```

### 3. Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod

# Environment variables will be prompted
```

### 4. Post-Deployment Verification

After deployment:
1. Check health endpoint: `curl https://staging.alljobmitra.com/api/health`
2. Test signup: Create a test account
3. Test job creation: Create a test job
4. Check database: Verify data persistence
5. Monitor logs: `vercel logs <deployment-url>`

---

## Production Deployment

### 1. Final Checklist Before Production

- [ ] All environment variables set (no public secrets)
- [ ] Database backed up
- [ ] SSL/TLS certificate configured
- [ ] Rate limiting enabled
- [ ] CORS properly configured
- [ ] Logging and monitoring setup
- [ ] Error tracking (Sentry) configured
- [ ] Performance monitoring active
- [ ] Load testing completed
- [ ] Security audit passed

### 2. Production Database Setup

```bash
# For managed service (recommended)
# Use Heroku PostgreSQL or AWS RDS

# Connection string format:
# DATABASE_URL="postgresql://user:password@hostname:5432/database"

# Run migrations on production
npm run db:push

# Do NOT seed production database with test data
```

### 3. Production Deployment

```bash
# Using Vercel (recommended for Next.js)
vercel --prod --env-file .env.production

# Or using Docker/Kubernetes
docker build -t alljobmitra:latest .
docker push alljobmitra:latest
# Deploy using your orchestration tool
```

### 4. Production Health Check

```bash
# Check API health
curl https://alljobmitra.com/api/health

# Expected response:
# { "status": "ok", "timestamp": "2024-12-20..." }

# Check database
curl https://alljobmitra.com/api/dashboard \
  -H "Authorization: Bearer <test-token>"

# Monitor errors
# - Check Sentry dashboard
# - Review server logs
# - Monitor database connections
```

### 5. Production Monitoring

Setup monitoring for:
- API response times
- Database query performance
- Error rates
- User activity
- Payment transactions
- Worker locations

Using tools like:
- Vercel Analytics
- Sentry for error tracking
- LogRocket for session replay
- Datadog for infrastructure

---

## Troubleshooting Common Issues

### Database Connection Error

```
Error: can't reach database server
```

Solution:
```bash
# Verify DATABASE_URL
echo $DATABASE_URL

# Test connection
npm run db:studio

# Ensure PostgreSQL is running
brew services list  # macOS
```

### API 500 Errors

```bash
# Check logs
vercel logs <url> --follow

# Common causes:
# 1. Missing environment variables
# 2. Database not migrated
# 3. Invalid Prisma schema
# 4. Runtime errors in code

# Solution:
npm run db:push
npm run db:generate
npm run build
```

### Authentication Issues

```
Error: NextAuth session not working
```

Solution:
```bash
# Regenerate NEXTAUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Add to .env
NEXTAUTH_SECRET="<new-generated-secret>"

# Rebuild
npm run build
```

### Slow Queries

```bash
# Enable Prisma query logging
DATABASE_LOG_LEVEL="query"

# Analyze slow queries
\timing on  # In PostgreSQL

# Add indexes if needed
prisma db execute --stdin < migrations/optimize.sql
```

---

## Rollback Procedure

If something goes wrong:

```bash
# Revert to previous deployment
vercel rollback

# Or revert database migration
# (Keep database backups before major changes)
pg_restore -d all_job_mitra backup.sql

# Redeploy
npm run build
vercel --prod
```

---

## Maintenance Schedule

### Daily
- Monitor error rates and logs
- Check payment transactions
- Monitor database connection pool

### Weekly
- Review performance metrics
- Check for security updates
- Validate data integrity

### Monthly
- Full backup of database
- Review and optimize queries
- Update dependencies
- Security audit

### Quarterly
- Load testing
- Disaster recovery drill
- Architecture review
- Performance optimization

---

## Scaling Considerations

As user base grows:

### Database
```sql
-- Add read replicas for scaling reads
-- Use connection pooling (PgBouncer)
-- Partition jobs table by date
-- Archive old jobs to separate database
```

### Caching
```typescript
// Implement Redis for:
// - Job listings
// - Worker locations
// - User profiles
// - Session storage
```

### CDN
```
// Use Cloudflare or similar for:
// - Static assets
// - Image optimization
// - Geographic distribution
```

### Microservices (Future)
```
// As data grows, consider:
// - Separate notification service
// - Payment processing service
// - Job matching service
// - Location service
```

---

## Ongoing Monitoring

### Key Metrics to Track

```txt
API Performance:
- Response time (target: < 200ms avg)
- Error rate (target: < 0.1%)
- Throughput (jobs/min)

Database:
- Query performance
- Connection pool usage
- Disk usage growth
- Transaction duration

Business:
- Jobs created per day
- Workers earned revenue
- Customer spending
- System uptime (target: 99.9%)
```

### Alert Thresholds

```
Critical (PagerDuty):
- Error rate > 1%
- Database unavailable
- Payment processing failing
- API response time > 500ms

Warning (Slack):
- Error rate > 0.5%
- Response time > 200ms
- Disk usage > 80%
- Slow queries detected
```

---

## Backup Strategy

```bash
# Automated daily backups to S3
pg_dump all_job_mitra | gzip > /backup/$(date +%Y%m%d).sql.gz

# Test restore monthly
pg_restore -d all_job_mitra_test backup.sql

# Keep 30 days of backups
find /backup -mtime +30 -delete
```

---

## Version Control & Changes

### Database Migrations

```bash
# Before making schema changes
git pull origin main
npm run db:push

# Make schema changes in prisma/schema.prisma
# Never edit generated Prisma Client

# Generate new schema
npm run db:generate

# Commit changes
git add prisma/
git commit -m "chore: update schema for [feature]"
git push origin [branch]

# Deploy via PR workflow
```

### API Changes

- Version in URL: `/api/v1/jobs`
- Maintain backward compatibility
- Deprecate gradually (3 versions)
- Document breaking changes

---

## Support & Documentation

Provide to operations team:
- ✅ API_DOCUMENTATION.md
- ✅ FRONTEND_INTEGRATION_GUIDE.md
- ✅ BACKEND_SETUP.md
- ✅ PROJECT_STRUCTURE.md
- [ ] DEPLOYMENT_GUIDE.md (this file)
- [ ] MONITORING_GUIDE.md
- [ ] TROUBLESHOOTING_GUIDE.md

All documentation should be in `/docs` folder and linked in README.

---

## Success Criteria

After deployment, verify:
- ✅ All endpoints responding (status 200/201)
- ✅ Database migrations completed
- ✅ Authentication working
- ✅ Jobs can be created and matched
- ✅ Payments securely processed
- ✅ Notifications delivering
- ✅ Real-time updates working (Socket.io optional)
- ✅ Performance within SLA
- ✅ Error tracking active
- ✅ Backups working

---

## Quick Reference

```bash
# Development
npm install
npm run db:push
npm run db:generate
npm run dev

# Testing
npm run test
npm run build

# Production Deployment
npm run build
vercel --prod

# Database Operations
npm run db:studio
npx prisma migrate dev
npm run db:seed
```

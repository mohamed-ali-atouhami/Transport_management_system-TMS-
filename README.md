# Transport Management System

A comprehensive transport management system built with Next.js, TypeScript, and PostgreSQL. Manage trips, shipments, drivers, vehicles, and clients with role-based access control.

## 🚀 Features

- **Role-Based Access Control**: Admin, Driver, and Client portals with distinct permissions
- **Trip Management**: Create, assign, and track trips with status updates
- **Shipment Management**: Request, assign, and track shipments end-to-end
- **Driver Portal**: View trips, update status, and report issues
- **Client Portal**: Request shipments, track deliveries, and view history
- **Admin Dashboard**: Comprehensive management interface with real-time stats
- **Notifications System**: In-app notifications for all important events
- **Image Upload**: Profile pictures and vehicle images via Cloudinary
- **Issue Reporting**: Drivers can report issues during trips
- **Expense Tracking**: Track trip-related expenses

## 📋 Prerequisites

- Node.js 20+ (22 in CI)
- PostgreSQL (Docker Compose below, existing install, or hosted)
- Clerk account (for authentication)
- Cloudinary account (for image uploads)
- Resend account (for emails - optional)

## 🛠️ Installation

1. **Clone the repository:**
```bash
git clone https://github.com/YOUR_USERNAME/transport-management-system.git
cd transport-management-system
```

2. **Install dependencies:**
```bash
npm install
```

3. **Set up environment variables:**
```bash
cp .env.example .env.local
```

Edit `.env.local` with your actual values (see [Environment Variables](#environment-variables) section).

4. **Set up the database:**

**Option A — Docker Compose (recommended for new clones, includes pgvector):**
```bash
docker compose up -d
# Uses credentials in .env.example (tms / tms / tms_db + tms_db_test)
npm run prisma:migrate
```

**Option B — existing local Postgres:**
```bash
npm run db:ensure-test-db   # creates tms_db_test if missing
npm run prisma:migrate
# If DB already matched schema via db push (M0b baseline only):
# npm run prisma:migrate:resolve-init
```

Prisma client is generated on `npm install` (postinstall).

5. **Run the development server:**
```bash
npm run dev
```

6. **Open [http://localhost:3000](http://localhost:3000)** in your browser

## 🔐 Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/tms_db"

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
CLERK_WEBHOOK_SECRET="whsec_..."

# Cloudinary (Image Upload)
CLOUDINARY_URL="cloudinary://api_key:api_secret@cloud_name"
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_UPLOAD_PRESET="transport_management_uploads"

# Resend (Email - Optional)
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="Transport Management System <noreply@yourdomain.com>"

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```


## 📁 Project Structure

```
transport-management-system/
├── prisma/
│   └── schema.prisma          # Database schema
├── src/
│   ├── app/                   # Next.js app router pages
│   │   ├── (dashboard)/      # Dashboard routes
│   │   │   ├── admin/        # Admin dashboard
│   │   │   ├── driver/       # Driver portal
│   │   │   ├── client/       # Client portal
│   │   │   └── list/         # List pages (users, trips, etc.)
│   │   └── api/              # API routes
│   ├── components/            # React components
│   │   ├── admin/           # Admin-specific components
│   │   ├── driver/          # Driver-specific components
│   │   ├── client/          # Client-specific components
│   │   └── ui/              # Reusable UI components
│   ├── lib/                  # Utilities and server actions
│   │   └── actions/         # Server actions
│   └── types/               # TypeScript types
├── docs/                     # Documentation
└── scripts/                  # Utility scripts
```

## 🧪 Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run typecheck` - TypeScript check
- `npm test` / `npm run test:unit` / `npm run test:integration` - Vitest (requires `TEST_DATABASE_URL`; see `.env.example`)
- `npm run test:e2e` - Playwright smoke tests
- `npm run db:ensure-test-db` - Create local `tms_db_test` when Postgres is running
- `npm run db:guard:test` - Verify test database URL before running tests
- `npm run prisma:generate` - Generate Prisma client
- `npm run prisma:drift:check` - Read-only drift check (local `tms_db` vs schema)
- `npm run prisma:migrate` - Create/apply migrations locally (`migrate dev`, local only)
- `npm run prisma:migrate:resolve-init` - Mark `0_init` applied on existing local DB (no DDL)
- `npm run prisma:migrate:deploy:test` - Apply migrations to `TEST_DATABASE_URL`
- `MIGRATE_DEPLOY_ACK=tms-v2` + `npm run prisma:migrate:deploy:integration` - Neon `tms-v2` only
- `npm run backfill:users` - Sync Clerk users to Prisma

### Database Migrations

Use migrations only (M0b). `prisma db push` is not wired in npm scripts.

```bash
# New migration (local)
npm run prisma:migrate

# Fresh test database
npm run prisma:migrate:deploy:test

# Production / cutover — see specs/m0b-migration-baseline.md and section 16 runbook
```

## 🚢 Deployment

See [DEPLOYMENT_STEP_BY_STEP.md](docs/DEPLOYMENT_STEP_BY_STEP.md) for the deployment instructions.

Quick deployment to Vercel:

1. Push your code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy!

## 📚 Documentation

- [Requirements](docs/REQUIREMENTS.md) - Project requirements and specifications
- [Roadmap](docs/ROADMAP.md) - Development roadmap and milestones
- [Deployment steps](docs/DEPLOYMENT_STEP_BY_STEP.md) - Vercel and Neon setup
- [Browser test steps](docs/BROWSER_TEST_STEPS.md) - Click-through checks
- [User guide](docs/USER_GUIDE.md) - How each role uses the app

## 🎯 Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM (Docker locally, Neon in production)
- **Authentication**: Clerk
- **UI**: shadcn/ui + Tailwind CSS
- **Image Storage**: Cloudinary
- **Email**: Resend
- **Deployment**: Vercel

## 👥 Roles & Permissions

### Admin
- Full access to all features
- User management
- Trip and shipment management
- Vehicle management
- Issue resolution
- Expense management

### Driver
- View assigned trips
- Update trip status
- Report issues
- View notifications
- View own profile

### Client
- Request shipments
- Track shipments
- View shipment history
- View notifications
- View own profile

## 🔔 Notifications

The system automatically creates notifications for:
- Trip assignments
- Trip status changes
- Shipment updates
- Issue reports and resolutions

## 🐛 Troubleshooting

### Database Connection Issues
- Verify `DATABASE_URL` is correct
- Ensure PostgreSQL is running
- Check database credentials

### Clerk Authentication Issues
- Verify Clerk keys are correct
- Check webhook secret is set
- Ensure webhook URL is configured in Clerk dashboard

### Image Upload Issues
- Verify `CLOUDINARY_URL` format is correct
- Check Cloudinary credentials
- Ensure upload preset exists

## 📧 HIRE ME 

[mohamedaliatouhami2002@gmail.com]

---

**Built with ❤️ using Next.js and TypeScript**

# HRFlow - Comprehensive HR Management Platform

HRFlow is a full-featured, production-ready Human Resource Management System built with Next.js 15, designed for Nigerian businesses but adaptable to any country's tax and labour regulations.

## Features

- **Employee Management** - Complete employee lifecycle from onboarding to offboarding
- **Payroll Processing** - Automated payroll with Nigerian PAYE tax calculation, pension, NHF, and NHIS deductions
- **Leave Management** - Multi-level approval workflows for 7 leave types
- **Attendance Tracking** - Clock-in/out with geolocation and overtime calculation
- **Recruitment (ATS)** - Job postings, candidate pipeline, interviews, and offer letters with AI scoring
- **Performance Management** - Review cycles, goal tracking, and competency assessments
- **Training & Development** - Training programmes with assignment tracking and certifications
- **Onboarding/Offboarding** - Configurable checklists with progress tracking
- **Document Management** - Versioned employee document storage
- **Reports & Analytics** - Dashboards with headcount, payroll, attendance, and turnover analytics
- **Real-time Notifications** - Pusher-powered live updates
- **Role-Based Access Control** - Super Admin, HR Admin, Department Manager, Payroll Accountant, Employee, Candidate
- **Audit Logging** - Complete trail of all system actions
- **Multi-currency Support** - Default NGN with configurable currencies
- **PDF Generation** - Payslips, offer letters, and reports

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| Authentication | NextAuth.js v5 (credentials + Google OAuth) |
| UI Components | Radix UI + Tailwind CSS + shadcn/ui |
| State Management | Zustand + TanStack Query |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Email | Resend + React Email |
| File Upload | UploadThing |
| Real-time | Pusher |
| PDF | @react-pdf/renderer |
| Payments | Paystack |

## Prerequisites

- **Node.js** 20.x or higher
- **PostgreSQL** 16.x (local install or Docker)
- **npm** 10.x or higher
- **Docker** and **Docker Compose** (optional, for containerised setup)

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/your-org/hrflow.git
cd hrflow
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and update the values. At minimum, set:

- `DATABASE_URL` - Your PostgreSQL connection string
- `NEXTAUTH_SECRET` - A random 32+ character secret (generate with `openssl rand -base64 32`)

### 4. Generate Prisma client

```bash
npx prisma generate
```

### 5. Create database tables

Using push (development):
```bash
npx prisma db push
```

Or using migrations (recommended for production):
```bash
npx prisma migrate dev --name init
```

### 6. Seed the database

```bash
npm run db:seed
```

This creates a full dataset including:
- 1 company (HRFlow Technologies)
- 8 departments with positions
- 1 super admin + 50 employees
- 10 job postings with 20 applications
- 5 months of payroll history
- Attendance, leave, performance, training data
- Nigerian public holidays for 2026

### 7. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Docker Setup

### Start all services (PostgreSQL + App + pgAdmin)

```bash
docker compose up -d
```

### First-time setup with Docker

```bash
# Start only the database
docker compose up -d postgres

# Run migrations and seed (from host machine)
npx prisma db push
npm run db:seed

# Then start the app
docker compose up -d app
```

### Access services

| Service | URL | Credentials |
|---------|-----|------------|
| App | http://localhost:3000 | See below |
| pgAdmin | http://localhost:5050 | admin@hrflow.com / admin123 |
| PostgreSQL | localhost:5432 | hrflow / hrflow123 |

### Stop services

```bash
docker compose down
```

To also remove data volumes:
```bash
docker compose down -v
```

## Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@hrflow.com | Admin@123 |
| Employees | {firstname}.{lastname}{n}@hrflow.com | Employee@123 |
| Candidates | {firstname}.{lastname}@gmail.com | Candidate@123 |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `NEXTAUTH_URL` | Yes | Application base URL |
| `NEXTAUTH_SECRET` | Yes | Secret for signing JWT tokens |
| `GOOGLE_CLIENT_ID` | No | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | No | Google OAuth client secret |
| `RESEND_API_KEY` | No | Resend API key for sending emails |
| `RESEND_FROM_EMAIL` | No | Sender email address |
| `UPLOADTHING_SECRET` | No | UploadThing secret for file uploads |
| `UPLOADTHING_APP_ID` | No | UploadThing application ID |
| `NEXT_PUBLIC_PUSHER_KEY` | No | Pusher public key for real-time features |
| `PUSHER_APP_ID` | No | Pusher application ID |
| `PUSHER_SECRET` | No | Pusher secret key |
| `PUSHER_CLUSTER` | No | Pusher cluster region (default: eu) |
| `PAYSTACK_SECRET_KEY` | No | Paystack secret for payment simulation |
| `ENCRYPTION_KEY` | No | 32-character key for encrypting sensitive data |

## Deployment Guide (Vercel + Neon)

### 1. Set up Neon database

1. Create an account at [neon.tech](https://neon.tech)
2. Create a new project and database
3. Copy the connection string

### 2. Deploy to Vercel

1. Push your code to GitHub
2. Import the repository in [Vercel](https://vercel.com)
3. Set environment variables in Vercel project settings:
   - `DATABASE_URL` = your Neon connection string
   - `NEXTAUTH_URL` = your Vercel deployment URL
   - `NEXTAUTH_SECRET` = a secure random string
   - All other required variables
4. Deploy

### 3. Run migrations on Neon

```bash
DATABASE_URL="your-neon-connection-string" npx prisma db push
DATABASE_URL="your-neon-connection-string" npm run db:seed
```

### Build settings for Vercel

- **Build Command**: `npx prisma generate && next build`
- **Output Directory**: `.next`
- **Install Command**: `npm ci`

## Switching Tax Rules for Different Countries

HRFlow's payroll engine is driven by the `PayrollSettings` model. To adapt for a different country:

### 1. Update tax brackets

Modify the `taxBrackets` JSON field in `PayrollSettings`. For example, for Kenya:

```json
[
  { "min": 0, "max": 288000, "rate": 10 },
  { "min": 288001, "max": 388000, "rate": 25 },
  { "min": 388001, "max": null, "rate": 30 }
]
```

### 2. Update statutory deduction rates

Update the following fields in `PayrollSettings`:
- `pensionRate` - Employee pension contribution percentage
- `employerPensionRate` - Employer pension contribution percentage
- `nhfRate` - National Housing Fund or equivalent (set to 0 if not applicable)
- `nhisRate` - National Health Insurance or equivalent (set to 0 if not applicable)

### 3. Update currency and locale

Update the `Company` model:
- `currency` - ISO 4217 currency code (e.g., "KES", "GHS", "ZAR")
- `country` - Country name
- `timezone` - IANA timezone

### 4. Modify tax calculation logic

The PAYE calculation in the payroll engine (`src/lib/payroll/`) applies brackets progressively. If your country uses a flat tax or different CRA (Consolidated Relief Allowance) rules, update the calculation functions accordingly.

## Project Structure

```
hrflow/
├── prisma/
│   ├── schema.prisma          # Database schema
│   └── seed.ts                # Database seed script
├── src/
│   ├── app/                   # Next.js App Router pages
│   │   ├── (auth)/            # Authentication pages
│   │   ├── (dashboard)/       # Main application pages
│   │   │   ├── dashboard/     # Overview dashboard
│   │   │   ├── employees/     # Employee management
│   │   │   ├── leave/         # Leave management
│   │   │   ├── attendance/    # Attendance tracking
│   │   │   ├── payroll/       # Payroll processing
│   │   │   ├── recruitment/   # ATS / Job postings
│   │   │   ├── performance/   # Reviews and goals
│   │   │   ├── training/      # Training management
│   │   │   ├── reports/       # Reports and analytics
│   │   │   └── settings/      # Company settings
│   │   └── api/               # API routes
│   ├── components/            # React components
│   │   ├── ui/                # shadcn/ui base components
│   │   ├── forms/             # Form components
│   │   ├── tables/            # Data table components
│   │   └── charts/            # Chart components
│   ├── generated/
│   │   └── prisma/            # Generated Prisma client
│   ├── lib/                   # Utility libraries
│   │   ├── auth/              # NextAuth configuration
│   │   ├── db/                # Database client
│   │   ├── payroll/           # Payroll calculation engine
│   │   ├── email/             # Email templates and sending
│   │   ├── pdf/               # PDF generation
│   │   └── validations/       # Zod schemas
│   ├── hooks/                 # Custom React hooks
│   ├── stores/                # Zustand stores
│   └── types/                 # TypeScript type definitions
├── public/                    # Static assets
├── docker-compose.yml         # Docker services
├── Dockerfile                 # Multi-stage Docker build
├── .env.example               # Environment variable template
└── package.json
```

## API Routes Summary

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/[...nextauth]` | Authentication endpoints |
| GET/POST | `/api/employees` | List / create employees |
| GET/PUT/DELETE | `/api/employees/[id]` | Get / update / delete employee |
| GET/POST | `/api/leave` | List / create leave requests |
| PUT | `/api/leave/[id]/approve` | Approve/reject leave |
| GET/POST | `/api/attendance` | List / record attendance |
| GET/POST | `/api/payroll` | List / create payroll runs |
| POST | `/api/payroll/[id]/process` | Process payroll |
| POST | `/api/payroll/[id]/approve` | Approve payroll |
| GET/POST | `/api/jobs` | List / create job postings |
| GET/POST | `/api/applications` | List / create applications |
| GET/POST | `/api/performance/reviews` | List / create reviews |
| GET/POST | `/api/training` | List / create trainings |
| GET | `/api/reports/[type]` | Generate reports |
| GET | `/api/notifications` | List notifications |
| PUT | `/api/notifications/[id]/read` | Mark notification as read |
| GET | `/api/audit-logs` | List audit trail |

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run db:seed` | Seed database with sample data |

## License

Proprietary - All rights reserved.

# ScheduleHelp

Mobile-first field sales planner for trade representatives. Plan visits, capture daily feedback, track outcomes, and generate weekly reports.

## Tech stack

- **Vite** + **React** + **TypeScript**
- **Supabase** (Auth, Postgres, Realtime, Storage)
- **date-fns**, **xlsx**, **lucide-react**

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase

Copy `.env.example` to `.env` and add your Supabase credentials:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

### 3. Run the database schema

In [Supabase SQL Editor](https://supabase.com/dashboard/project/_/sql), run the contents of `supabase/schema.sql` to create all tables, RLS policies, and triggers.

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Project structure

```
src/
├── components/     # Layout, shared UI
├── hooks/         # useAuth
├── lib/           # Supabase client
├── pages/         # Screens (Dashboard, Today, Weekly, etc.)
├── services/      # Supabase data layer
└── types/         # TypeScript types
```

## Main screens

| Screen | Description |
|--------|-------------|
| **Dashboard** | Today's progress, planned visits, overdue follow-ups |
| **Today** | Daily route with visit status, swap backups, custom tasks, success story |
| **Weekly** | Week planner with area-based suggestions |
| **6-week** | Rolling 6-week overview |
| **Customers** | Search and filter customer list |
| **Areas** | Manage areas (Pretoria, Harties, West Rand, etc.) |
| **Import** | Excel/CSV customer import (Name, Location Name, Contact, Cell) |
| **Reports** | Weekly report with copy-to-clipboard |
| **Manager** | Team overview (manager role) |
| **Settings** | Profile, sign out |

## Business rules

- Target **8 productive visits per day**
- Trade hours: 9am–4pm; admin: 8–9am, 4–5pm
- Backup customers suggested per area
- Scoring: days since visit, active status, priority, overdue follow-ups

## Build

```bash
npm run build
```

Output in `dist/`.

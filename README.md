# FoodRescue MVP

**Tagline:** Rescue More. Waste Less. Feed More.

A professional-grade food rescue coordination platform connecting donors, NGOs, and volunteers. Built for the hackathon to demonstrate adaptive rescue coordination — handling partial allocations, failed pickups, and complete delivery verification.

## 🎯 What Makes FoodRescue Different

**Adaptive Food Rescue Coordination** — We don't just list donations:

1. **Partial Allocations** — One 120-meal donation splits across multiple NGOs based on actual capacity
2. **Failed Rescue Recovery** — When volunteers cancel, admins reassign without losing food
3. **Verified Delivery** — Hashed confirmation codes ensure food reaches intended recipients

## 🏗️ Tech Stack

- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS + React Router
- **Backend:** Supabase (PostgreSQL + Auth + RLS)
- **Icons:** Lucide React
- **Charts:** Recharts

## 📦 Quick Start

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
# Add your Supabase URL and anon key

# 3. Run
npm run dev
```

## 🗄️ Database Setup (Required)

### Step 1: Create Supabase Project
1. Go to [supabase.com](https://supabase.com)
2. Create new project
3. Copy Project URL and Anon Key to `.env`

### Step 2: Run Migrations
In Supabase SQL Editor, run **in order**:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_functions.sql`

### Step 3: Create Demo Users
In **Authentication** > **Users**, create these 7 users:

| Email | Password | Role |
|-------|----------|------|
| donor1@foodrescue.demo | Demo@123 | donor |
| donor2@foodrescue.demo | Demo@123 | donor |
| ngo1@foodrescue.demo | Demo@123 | ngo |
| ngo2@foodrescue.demo | Demo@123 | ngo |
| volunteer1@foodrescue.demo | Demo@123 | volunteer |
| volunteer2@foodrescue.demo | Demo@123 | volunteer |
| admin@foodrescue.demo | Admin@123 | admin |

**After creating each user**, insert their profile:

```sql
-- Replace USER_UUID with actual user ID from auth.users
INSERT INTO profiles (id, full_name, email, role, account_status)
VALUES ('USER_UUID', 'Display Name', 'email@foodrescue.demo', 'ROLE', 'active');
```

### Step 4: Seed Demo Data
Update UUIDs in `supabase/migrations/004_seed_demo_data.sql`, then run:

```sql
SELECT seed_demo_data();
```

This creates the 120-meal hero scenario with partial allocations and cancelled volunteer.

## 🎬 Hero Demo Scenario

**The 120-meal test** (10 minutes):

1. **Login as donor1** → View "Wedding Biryani & Karahi" (120 meals)
   - 70 meals accepted by NGO1
   - 50 meals remaining

2. **Login as ngo2** → Browse donations → Accept remaining 50 meals
   - Status changes to "fully_allocated"

3. **Login as volunteer1** → Accept 70-meal pickup → Cancel immediately
   - Reason: "Emergency - unable to complete"

4. **Login as admin** → Go to Failed Rescues → Reassign to volunteer2

5. **Login as volunteer2** → Accept → Confirm pickup → Deliver → Enter code

6. **Check impact dashboard** → 120 meals rescued ✅

**Result:** Complete adaptive workflow demonstrated.

## 👥 User Roles

| Role | Key Features |
|------|-------------|
| **Donor** | Create donations, view matching recommendations, track rescues |
| **NGO** | Publish demand, accept partial quantities, confirm delivery |
| **Volunteer** | Accept assignments, confirm pickup, verify handover |
| **Admin** | Verify NGOs, reassign failed pickups, monitor operations |

## 🗄️ Database (11 Tables)

- **profiles** — All users
- **donor_profiles, ngo_profiles, volunteer_profiles** — Role-specific data
- **ngo_demands** — Active food demands
- **donations** — Food listings
- **matches** — Donation-to-NGO allocations
- **assignments** — Volunteer tasks
- **safety_checks** — Food handling records
- **delivery_confirmations** — Verified deliveries (hashed codes)
- **rescue_events** — Complete audit trail

**40+ RLS policies** enforce role-based access.

## 🔒 Security Highlights

- **RLS on every table** — Users can only see their own data
- **Server-side quantity validation** — Transactional functions prevent over-allocation
- **Hashed confirmation codes** — SHA-256, single-use, server-verified
- **Admin-only functions** — Protected by RLS, not just hidden buttons
- **No secrets in frontend** — Service-role key never exposed

## 🚢 Deploy to Vercel

```bash
git push origin main
# Then connect to Vercel dashboard
# Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
```

## 📊 Project Stats

- **Files Created:** 60+
- **Lines of Code:** 10,000+
- **Components:** 20+
- **Services:** 6 (donation, matching, NGO, volunteer, admin, analytics)
- **Pages:** 10+ (landing, auth, 4 dashboards, etc.)
- **Database Functions:** 4 transactional functions

## ⚠️ Known Limitations

1. **Maps:** Distance calculations work, but no interactive maps
2. **Image Upload:** Image URL field exists, file upload not implemented
3. **Email Notifications:** In-app only
4. **Real-time:** Manual refresh required
5. **Pagination:** All items load at once

## 📝 Files Created

```
60+ files including:
- 4 SQL migrations
- 10+ page components
- 6 service modules
- 7 common UI components
- 3 layout components
- Complete type definitions
- Matching engine with weighted scoring
- Transactional allocation functions
```

## 🧪 Testing Instructions

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for:
- Manual testing checklist
- Security testing scenarios
- Responsive breakpoint testing
- E2E hero scenario walkthrough

## 📄 License

MIT — Free to use with attribution

## 🙏 Built With

- **Kiro IDE** — AI-powered development
- **Supabase** — Backend infrastructure
- **Vercel** — Hosting
- **Tailwind CSS** — Design system

---

**Status:** ✅ MVP Complete — Ready for Hackathon
**Demo:** Available after Supabase setup
**Documentation:** Complete setup guide included

💚 Built with passion for social impact

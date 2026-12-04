# FoodRescue MVP — Implementation Tasks

All tasks reflect the current state of the codebase. Status is based on what is verified in `src/` and `supabase/migrations/`.

---

## Phase 1: Foundation ✅

- [x] Initialise Vite + React + TypeScript project
- [x] Install dependencies: react-router-dom, @supabase/supabase-js, lucide-react, recharts, date-fns
- [x] Configure Tailwind CSS with custom design tokens (forest, fresh, mint, offwhite, darktext, amber, coral)
- [x] Add Plus Jakarta Sans and Inter from Google Fonts in index.html
- [x] Configure path alias `@/` → `src/` in vite.config.ts and tsconfig.json
- [x] Create `src/lib/supabase.ts` — single Supabase client instance
- [x] Create `src/lib/utils.ts` — formatDate, formatDateTime, calculateDistance, hashCode
- [x] Create `src/lib/gemini.ts` — deterministic fallback stubs (no AI dependency)
- [x] Create `src/types/database.types.ts` — all 11 table interfaces and status union types
- [x] Create common components: Button, Modal, StatusBadge, StatCard, EmptyState, LoadingState, ErrorState
- [x] Create layout components: AppLayout, Sidebar, Topbar
- [x] Create `src/hooks/useAuth.ts` — AuthContext, useAuthState, useAuth
- [x] Create `src/app/providers.tsx` — wraps app in AuthContext
- [x] Create `src/app/ProtectedRoute.tsx` — redirects by role
- [x] Create `.env.example`
- [x] Create public/logo.svg

---

## Phase 2: Database & Authentication ✅

- [x] Write `001_initial_schema.sql` — 11 tables with UUID PKs, FK constraints, check constraints, indexes
- [x] Write `002_rls_policies.sql` — RLS on all 11 tables, `get_my_role()` function, `sync_role_to_jwt` trigger
- [x] Fix RLS infinite recursion — replace `SELECT FROM profiles` checks with `get_my_role()` JWT reads
- [x] Write `003_functions.sql` — 4 SECURITY DEFINER RPCs confirmed working in Supabase
- [x] Write `004_seed_demo_data.sql` — `seed_demo_data()` function for Lahore demo dataset
- [x] Run all migrations in Supabase SQL Editor (001–003 confirmed, seed data inserted)
- [x] Create 7 demo auth users in Supabase Authentication dashboard
- [x] Insert profiles rows for all 7 demo users with correct UUIDs
- [x] Sync roles to JWT metadata: `UPDATE auth.users SET raw_user_meta_data`
- [x] Insert donor_profiles, ngo_profiles, volunteer_profiles for demo users
- [x] Insert ngo_demands (4 records), donations (5 records including 120-meal hero donation)
- [x] Insert hero scenario matches: NGO1 accepted 70, NGO2 offered 50
- [x] Insert hero scenario assignments: volunteer1 cancelled, volunteer2 pending
- [x] Insert rescue_events audit trail for hero scenario
- [x] Build LoginPage — reads role from JWT `user_metadata`, redirects to role dashboard
- [x] Build RegisterPage — 2-step form, role limited to donor/ngo/volunteer
- [x] Verify login works for all 7 demo accounts

---

## Phase 3: Donor Module ✅

- [x] Build DonorDashboard — stats (total, active, completed, meals), recent donations list, quick actions
- [x] Wire DonorDashboard to real data via getDonorProfile + getDonorDonations
- [x] Build CreateDonation — full form with all fields, success redirect
- [x] Build MyDonations — filterable list by status, click-through to detail
- [x] Build DonationDetail — allocation bar, accepted match list, NGO recommendations, rescue event timeline, offer-to-NGO modal
- [x] Build DonorImpact — Recharts bar chart by category, summary stats
- [x] Fix `getDonorProfile` to use `.maybeSingle()` instead of `.single()`
- [x] Add `/donor/create`, `/donor/donations`, `/donor/donation/:id`, `/donor/impact` to router

---

## Phase 4: Matching Engine ✅

- [x] Build `matching.service.ts` — deterministic 5-factor weighted scoring
- [x] Implement demand fit scoring (35%) — matches food_category, scores by remaining_quantity ratio
- [x] Implement capacity scoring (25%) — NGO receiving_capacity vs donation quantity
- [x] Implement pickup feasibility scoring (20%) — hours until deadline
- [x] Implement category compatibility scoring (10%) — preferred_food_categories check
- [x] Implement proximity scoring (10%) — Haversine distance from coordinates
- [x] Filter: exclude NGOs with existing accepted match for the same donation
- [x] Filter: exclude NGOs scoring below 0.30
- [x] Sort results descending by score
- [x] Build `createMatch()` — inserts match with status `offered`, logs rescue_event
- [x] Render recommendations in DonationDetail with score, reasons, suggested quantity, Offer button

---

## Phase 5: NGO Module ✅

- [x] Build NgoDashboard — stats, demo badge, verification status badge
- [x] Build pending offers list — Accept / Reject buttons with real handlers
- [x] Build available donations table — readable by NGOs via RLS
- [x] Build active demands list with fulfillment progress bar
- [x] Wire Accept to `acceptMatch()` → calls `accept_match` RPC
- [x] Wire Reject to `rejectMatch()` — requires reason, logs rescue_event
- [x] Build Publish Demand modal — food_category, requested_quantity, required_by
- [x] Fix NGO RLS policies — clean slate drop + recreate to resolve access errors
- [x] Fix `getNgoProfile` to use `.maybeSingle()`

---

## Phase 6: Volunteer Module ✅

- [x] Build VolunteerDashboard — stats (pending, active, completed), assignments list
- [x] Show volunteer availability_status and transport_type in header
- [x] List assignments with donation name, quantity, pickup address, NGO name
- [x] Show pickup_status and delivery_status badges per assignment
- [x] Wire Accept to `acceptAssignment()` — updates status, sets volunteer assigned, generates + stores hashed confirmation code
- [x] Wire Cancel to `cancelAssignment()` — frees volunteer, logs rescue_event
- [x] Wire Confirm Pickup to `confirmPickup()` — updates match to collected, logs event
- [x] Wire Verify Delivery to `verifyDelivery()` → calls `verify_delivery` RPC
- [x] Fix `getVolunteerProfile` to use `.maybeSingle()`

---

## Phase 7: Admin Module ✅

- [x] Build AdminDashboard — platform-wide stats (donors, verified NGOs, donations, active rescues, completed, failed pickups, total meals)
- [x] Show system health status panel
- [x] Quick action cards: Verify NGOs, Failed Rescues, Impact Report
- [x] Admin data loaded via direct Supabase queries (get_my_role() = 'admin' RLS allows full access)

---

## Phase 8: Router & Navigation ✅

- [x] Register all role routes in router.tsx — `/donor/*`, `/ngo/*`, `/volunteer/*`, `/admin/*`
- [x] Fix wildcard `*` route — was catching all unregistered paths and redirecting to landing page
- [x] Add `/404` NotFoundPage
- [x] Wire all sidebar nav items to real routes
- [x] Wire all dashboard action buttons with navigate() calls

---

## Phase 9: Bug Fixes & RLS Hardening ✅

- [x] Fix `get_donation_allocation` RPC — JSONB coerce error resolved by using intermediate variable
- [x] Fix `accept_match` RPC — same JSONB coerce fix
- [x] Fix `cancel_match` RPC — same fix
- [x] Fix `verify_delivery` RPC — moved SELECT before UPDATE to avoid RETURNING clause issue
- [x] Fix profiles RLS infinite recursion — replaced self-referencing EXISTS with get_my_role()
- [x] Fix donor_profiles, ngo_profiles, volunteer_profiles RLS — clean slate rebuild
- [x] Fix donations RLS — separate policies per role
- [x] Sync JWT metadata for all existing demo users

---

## Remaining / In Progress

- [ ] Admin: NGO verification flow (approve/reject with UI confirmation)
- [ ] Admin: Failed Rescues list with reassignment action
- [ ] Admin: Rescue events audit trail view
- [ ] Admin: Full impact analytics with Recharts
- [ ] Volunteer: delivery verification code entry UI
- [ ] NGO: accepted donations detail view
- [ ] NGO: delivery confirmation receipt flow
- [ ] Safety checks: food handling checklist form and display
- [ ] Responsive refinement: tablet and mobile layouts
- [ ] Vercel deployment configuration

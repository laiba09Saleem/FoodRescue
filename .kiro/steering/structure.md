# FoodRescue — Project Structure

## Root Layout

```
FoodRescue/
├── public/
│   └── logo.svg
├── src/
│   ├── app/                  # Routing, providers, auth guard
│   ├── components/           # Reusable UI components
│   ├── hooks/                # React hooks
│   ├── lib/                  # Supabase client, utilities, Gemini stub
│   ├── pages/                # Route-level page components (by role)
│   ├── services/             # All Supabase queries (never inline in components)
│   ├── styles/               # Global CSS (Tailwind base + component classes)
│   ├── types/                # TypeScript types mirroring DB schema
│   ├── main.tsx              # Entry point
│   └── vite-env.d.ts
├── supabase/
│   └── migrations/           # Numbered SQL migration files
├── .env                      # Local credentials (gitignored)
├── .env.example              # Template for required env vars
├── index.html
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── vite.config.ts
```

---

## src/app/

| File | Purpose |
|------|---------|
| `App.tsx` | Root component — wraps RouterProvider in Providers |
| `router.tsx` | All routes; each protected route wraps with ProtectedRoute |
| `providers.tsx` | AuthContext provider using useAuthState hook |
| `ProtectedRoute.tsx` | Redirects unauthenticated users; enforces allowedRoles |

---

## src/pages/ (by role)

```
pages/
├── LandingPage.tsx           # Public marketing page (/)
├── LoginPage.tsx             # /login — reads role from JWT on success
├── RegisterPage.tsx          # /register — donor / ngo / volunteer only
├── donor/
│   ├── DonorDashboard.tsx    # /donor/dashboard — overview + stats
│   ├── CreateDonation.tsx    # /donor/create — donation form
│   ├── MyDonations.tsx       # /donor/donations — filterable list
│   ├── DonationDetail.tsx    # /donor/donation/:id — allocation, recommendations, timeline
│   └── DonorImpact.tsx       # /donor/impact — charts + summary
├── ngo/
│   └── NgoDashboard.tsx      # /ngo/* — overview, demands, offers, accepted, history
├── volunteer/
│   └── VolunteerDashboard.tsx # /volunteer/* — assignments, pickup, delivery
└── admin/
    └── AdminDashboard.tsx    # /admin/* — monitoring, verification, analytics
```

---

## src/services/

Each file owns one domain. Components import from services, never call supabase directly.

| File | Owns |
|------|------|
| `donation.service.ts` | CRUD for donations, status transitions, donor profile lookup |
| `matching.service.ts` | Deterministic NGO scoring, recommendations, createMatch |
| `ngo.service.ts` | NGO profile, demands, acceptMatch (calls RPC), rejectMatch |
| `volunteer.service.ts` | Assignments, acceptAssignment, confirmPickup, verifyDelivery (calls RPC) |

---

## src/components/

```
components/
├── common/
│   ├── Button.tsx            # variant: primary | secondary | outline | danger
│   ├── Modal.tsx             # Accessible overlay with backdrop
│   ├── StatusBadge.tsx       # Colour-coded pill for all status values
│   ├── StatCard.tsx          # Dashboard metric card with icon
│   ├── EmptyState.tsx        # Centred empty state with optional action
│   ├── LoadingState.tsx      # Spinner with message
│   └── ErrorState.tsx        # Error display with optional retry
└── layout/
    ├── AppLayout.tsx         # Shell: Sidebar + Topbar + main content
    ├── Sidebar.tsx           # Desktop persistent / mobile overlay nav
    └── Topbar.tsx            # User name, role, logout button
```

---

## src/lib/

| File | Purpose |
|------|---------|
| `supabase.ts` | Creates and exports the Supabase client using env vars |
| `utils.ts` | `formatDate`, `formatDateTime`, `calculateDistance`, `hashCode` |
| `gemini.ts` | Optional AI explanation stubs — always returns deterministic fallback |

---

## src/hooks/

| File | Purpose |
|------|---------|
| `useAuth.ts` | `useAuthState` creates AuthContext; `useAuth` consumes it |

---

## src/types/

| File | Purpose |
|------|---------|
| `database.types.ts` | All TypeScript interfaces and union types mirroring the 11 DB tables |

---

## supabase/migrations/

Files are numbered and must be run in order in Supabase SQL Editor.

| File | Purpose |
|------|---------|
| `001_initial_schema.sql` | 11 tables, indexes, FK constraints, check constraints |
| `002_rls_policies.sql` | RLS enable + all policies + `get_my_role()` + `sync_role_to_jwt` trigger |
| `003_functions.sql` | 4 SECURITY DEFINER RPCs: get_donation_allocation, accept_match, cancel_match, verify_delivery |
| `004_seed_demo_data.sql` | `seed_demo_data()` function — call after creating auth users |
| `005+` | Incremental fixes applied during development — run in order |

---

## Routing Convention

- Public routes: `/`, `/login`, `/register`
- Donor routes: `/donor/*` — ProtectedRoute allowedRoles={['donor']}
- NGO routes: `/ngo/*` — ProtectedRoute allowedRoles={['ngo']}
- Volunteer routes: `/volunteer/*` — ProtectedRoute allowedRoles={['volunteer']}
- Admin routes: `/admin/*` — ProtectedRoute allowedRoles={['admin']}
- Unmatched: redirect to `/404`

---

## Adding a New Page

1. Create the component in `src/pages/<role>/PageName.tsx`
2. Add the route in `src/app/router.tsx` wrapped in `ProtectedRoute`
3. Add the nav item to the `NAV_ITEMS` array in the relevant dashboard/layout
4. If it needs data, add a function to the relevant `src/services/*.service.ts`

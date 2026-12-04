# FoodRescue — Tech Stack

## Frontend

| Tool | Version | Purpose |
|------|---------|---------|
| React | 18.3.1 | UI framework |
| TypeScript | 5.3.3 | Type safety across all source files |
| Vite | 5.1.0 | Build tool and dev server |
| Tailwind CSS | 3.4.1 | Utility-first styling with custom design tokens |
| React Router | 6.22.0 | Client-side routing with protected routes |
| Lucide React | 0.344.0 | Icon library |
| Recharts | 2.12.0 | Charts and analytics visualisations |
| date-fns | 3.3.1 | Date formatting and calculations |

### Design Tokens (tailwind.config.js)
```
forest:   #143C36   (primary dark green — sidebar, headings)
fresh:    #2E8B68   (primary action green — buttons, links)
mint:     #DCEFE6   (soft backgrounds, badges)
offwhite: #F7F8F4   (page background)
darktext: #24312D   (body text)
amber:    #E9A23B   (warnings, urgent states)
coral:    #D96B61   (errors, danger actions)
```

### Typography
- **Headings:** Plus Jakarta Sans (loaded from Google Fonts)
- **Body / UI:** Inter (loaded from Google Fonts)

---

## Backend — Supabase

| Feature | Usage |
|---------|-------|
| PostgreSQL | Primary database — 11 tables |
| Supabase Auth | Email/password authentication; roles stored in `raw_user_meta_data` |
| Row Level Security | Enabled on all 11 tables; policies use `get_my_role()` helper |
| RPCs (SECURITY DEFINER) | All transactional operations — allocation, delivery verification |
| pgcrypto extension | SHA-256 hashing for delivery confirmation codes |
| uuid-ossp extension | UUID generation for primary keys |

### Key RPC Functions
```
get_donation_allocation(p_donation_id)   → allocation summary with accepted matches
accept_match(p_match_id, p_ngo_user_id) → row-locked allocation, prevents over-allocation
cancel_match(p_match_id, p_user_id)     → releases quantity, updates donation status
verify_delivery(p_assignment_id, ...)   → validates SHA-256 code, marks delivered
get_my_role()                           → reads role from JWT (no profiles table query)
```

### RLS Pattern
All policies use `get_my_role()` which reads from `auth.jwt() -> 'user_metadata' ->> 'role'` to avoid infinite recursion. Never query the `profiles` table inside a `profiles` policy.

---

## Deployment

| Layer | Service |
|-------|---------|
| Frontend hosting | Vercel |
| Backend / database | Supabase (hosted PostgreSQL) |
| Environment variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` in `.env` |

### Environment Variables
```
VITE_SUPABASE_URL       — Supabase project URL
VITE_SUPABASE_ANON_KEY  — Supabase anon/public key (safe for frontend)
```
The service-role key is never used in frontend code.

---

## Path Aliases
`@/` maps to `src/` via `vite.config.ts` and `tsconfig.json`.

```ts
// Example
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/common/Button'
```

---

## Conventions

- All Supabase queries go through `src/services/` — never inline in components
- Use `.maybeSingle()` instead of `.single()` when a row may legitimately not exist
- All state-changing database operations use RPCs, not direct table mutations from the client
- Status transitions are validated before any update — invalid transitions are rejected
- Every meaningful state change appends a row to `rescue_events` for the audit trail

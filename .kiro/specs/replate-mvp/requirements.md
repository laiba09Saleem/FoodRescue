# FoodRescue MVP — Requirements

## Functional Requirements

### FR-01: Authentication & Role Access
- Users register as donor, ngo, or volunteer only — admin is provisioned separately
- On login, role is read from JWT `user_metadata.role` (not from a profiles table query)
- After login, user is redirected to their role-specific dashboard
- ProtectedRoute enforces `allowedRoles` on every dashboard route
- Role cannot be self-assigned or escalated by the user

### FR-02: Donor — Donation Management
- Donor can create a donation with: food_name, food_category, quantity, unit, preparation_time, pickup_deadline, storage_conditions, packaging_status, pickup_address, city
- Donation is created with status `available`
- Donor can view all their donations with status filter
- Donor can click into a donation detail to see: allocation bar, accepted matches, NGO recommendations, rescue event timeline
- Donation status transitions are validated — only allowed transitions proceed

**Valid donation status transitions:**
```
draft              → available | cancelled
available          → partially_allocated | fully_allocated | cancelled | expired
partially_allocated → fully_allocated | in_rescue | available | expired
fully_allocated    → in_rescue | cancelled
in_rescue          → completed | partially_allocated
completed          → (terminal)
cancelled          → (terminal)
expired            → (terminal)
```

### FR-03: Donor — Matching Recommendations
- DonationDetail page fetches ranked NGO recommendations via `getNgoRecommendations()`
- Each recommendation shows: NGO name, match score (0–100%), suggested quantity, demand fit reason, distance note
- Donor can offer a specific quantity to a recommended NGO — this creates a match with status `offered`
- Recommendation is never presented as a confirmed acceptance

**Matching weights (deterministic, configurable):**
```
Demand fit:           35%
Receiving capacity:   25%
Pickup feasibility:   20%
Category match:       10%
Geographic proximity: 10%
```

### FR-04: Partial Allocation
- One donation may be offered/accepted by multiple NGOs
- Each NGO accepts a quantity ≤ remaining unallocated quantity
- `accept_match()` RPC uses `FOR UPDATE` row locking to prevent concurrent over-allocation
- After acceptance: donation status updates to `partially_allocated` or `fully_allocated`
- Remaining quantity is always visible and available for new matches
- Cancelled or rejected matches release their quantity back

### FR-05: NGO — Demand & Acceptance
- NGO can publish a food demand: food_category, requested_quantity, required_by
- NGO sees pending match offers on dashboard
- NGO can accept an offer (calls `accept_match` RPC) or reject with a mandatory reason
- NGO can see accepted donations, incoming deliveries, and distribution history
- Demo NGOs are visibly marked with a DEMO badge (`is_demo = true`)
- NGO verification status (pending/verified/rejected) is set by admin only

### FR-06: Volunteer — Assignment Workflow
- Volunteer sees available assignments (pickup_status = pending)
- Volunteer accepts → pickup_status = `accepted`; a SHA-256 confirmation code is generated and stored hashed in `delivery_confirmations`
- Volunteer confirms pickup → pickup_status = `picked_up`, delivery_status = `delivery_in_progress`
- Volunteer delivers → enters confirmation code → `verify_delivery()` RPC validates hash
- On delivery verified: delivery_status = `delivered`, match status = `delivered`, volunteer availability reset to `available`
- If all matches for a donation are delivered: donation status = `completed`

**Valid assignment pickup_status transitions:**
```
pending → accepted | rejected
accepted → pickup_in_progress | cancelled
pickup_in_progress → picked_up | cancelled | failed
picked_up → delivery_in_progress
```

**Valid assignment delivery_status transitions:**
```
pending → delivery_in_progress
delivery_in_progress → delivered | failed
```

### FR-07: Failed Rescue Recovery
- When volunteer cancels: assignment pickup_status = `cancelled`, cancellation_reason recorded, volunteer availability = `available`
- The accepted NGO match is preserved — it is not cancelled
- Admin sees cancelled assignments in Failed Rescues view
- Admin creates a new assignment for the same match, with `reassigned_from` pointing to the cancelled assignment
- Both events (cancellation + reassignment) are recorded in `rescue_events`

### FR-08: Delivery Verification
- On assignment acceptance, a 6-character alphanumeric code is generated client-side
- Code is hashed with SHA-256 (`crypto.subtle.digest`) before being stored in `delivery_confirmations.confirmation_code_hash`
- The plaintext code is shown to the volunteer once and never stored
- On delivery: volunteer submits plaintext code + delivered_quantity
- `verify_delivery()` RPC hashes the submitted code and compares to stored hash
- If matched and not already verified: marks delivered, logs event, updates statuses
- Code is single-use — resubmission returns "Delivery already confirmed"

### FR-09: Safety Checks
- Food handling records collected: preparation_time_confirmed, storage_confirmed, packaging_confirmed, contamination_check_passed, notes
- Review status: pending → approved | flagged
- Warnings shown for missing storage info, expired deadlines, failed checklist items
- No AI or automated system approves food as safe — human review is authoritative

### FR-10: Admin Functions
- Admin can verify or reject NGO profiles (verification_status)
- Admin can view all donations, matches, assignments across all users
- Admin can reassign failed/cancelled pickups to available volunteers
- Admin can view the complete rescue_events audit trail
- Admin can view impact analytics: total listed, accepted, collected, delivered (counted separately — no uncompleted donation counted as rescued)
- All admin actions enforced server-side via RLS (`get_my_role() = 'admin'`), not just hidden buttons

### FR-11: Impact Metrics
Metrics must use real completed database records only:

| Metric | Source |
|--------|--------|
| Total meals listed | SUM(donations.quantity) |
| Total meals accepted | SUM(matches.allocated_quantity) WHERE status IN (accepted, collected, delivered) |
| Total meals collected | SUM(matches.allocated_quantity) WHERE status IN (collected, delivered) |
| Total meals delivered | SUM(delivery_confirmations.delivered_quantity) WHERE verified_at IS NOT NULL |
| Active rescues | donations WHERE status IN (available, partially_allocated, fully_allocated, in_rescue) |
| Failed pickups | assignments WHERE pickup_status IN (cancelled, failed) |

---

## Security Requirements

### SR-01: RLS on Every Table
Row Level Security is enabled on all 11 tables. No table is accessible without an explicit policy.

### SR-02: No Profiles Recursion
Policies on the `profiles` table must never query the `profiles` table. Use `get_my_role()` which reads from the JWT.

### SR-03: Role Integrity
- Role is written to `auth.users.raw_user_meta_data` by the `sync_role_to_jwt` trigger on profiles insert/update
- `get_my_role()` reads from JWT — no round-trip to `profiles` table
- Frontend role information is never trusted for authorization

### SR-04: Confirmation Code Security
- Plaintext code never stored in database
- Only SHA-256 hash stored in `delivery_confirmations.confirmation_code_hash`
- Verification done inside SECURITY DEFINER RPC — hash comparison server-side
- Single-use enforced by checking `verified_at IS NOT NULL`

### SR-05: Quantity Integrity
- `accept_match()` RPC locks both the match row and donation row with `FOR UPDATE` before calculating remaining quantity
- Over-allocation returns an error with available/requested quantities
- Remaining quantity can never go negative — enforced by GREATEST(0, ...) in demand updates

### SR-06: Service Role Key
The Supabase service-role key is never used in frontend code. Only the anon public key (`VITE_SUPABASE_ANON_KEY`) is exposed to the browser.

### SR-07: Admin Provisioning
Admin accounts are created directly in Supabase Auth dashboard — never through the public `/register` route. The register page only allows donor, ngo, volunteer role selection.

### SR-08: Cross-User Isolation
- Donors can only read/write their own donations and donor_profiles row
- NGOs can only read/write their own ngo_profiles, ngo_demands, and matches where ngo_id matches
- Volunteers can only read/write their own volunteer_profiles and assignments where volunteer_id matches
- No user can read private records of unrelated organizations

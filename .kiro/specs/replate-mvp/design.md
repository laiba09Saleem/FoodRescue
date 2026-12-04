# FoodRescue MVP — Design

## Database Schema

### Table 1: profiles
Central user table. One row per auth.users entry.

```sql
id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
full_name       TEXT NOT NULL
email           TEXT
phone           TEXT
role            TEXT NOT NULL CHECK (role IN ('donor','ngo','volunteer','admin'))
avatar_url      TEXT
account_status  TEXT DEFAULT 'active' CHECK (... IN ('active','suspended','pending'))
created_at      TIMESTAMPTZ DEFAULT NOW()
updated_at      TIMESTAMPTZ DEFAULT NOW()
```

### Table 2: donor_profiles
```sql
id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id             UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE  UNIQUE
organization_name   TEXT
donor_type          TEXT CHECK (... IN ('restaurant','bakery','wedding_hall','caterer','other'))
address             TEXT
city                TEXT
latitude            NUMERIC(10,7)
longitude           NUMERIC(10,7)
verification_status TEXT DEFAULT 'pending' CHECK (... IN ('pending','verified','rejected'))
created_at          TIMESTAMPTZ DEFAULT NOW()
```

### Table 3: ngo_profiles
```sql
id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id                   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE  UNIQUE
organization_name         TEXT NOT NULL
registration_number       TEXT
description               TEXT
address / city            TEXT
latitude / longitude      NUMERIC(10,7)
receiving_capacity        INTEGER CHECK (>= 0)
preferred_food_categories JSONB DEFAULT '[]'
verification_status       TEXT DEFAULT 'pending' CHECK (... IN ('pending','verified','rejected'))
is_demo                   BOOLEAN DEFAULT FALSE
created_at                TIMESTAMPTZ DEFAULT NOW()
```

### Table 4: volunteer_profiles
```sql
id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id             UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE  UNIQUE
city / address      TEXT
latitude / longitude NUMERIC(10,7)
availability_status TEXT DEFAULT 'available' CHECK (... IN ('available','unavailable','assigned'))
transport_type      TEXT
created_at          TIMESTAMPTZ DEFAULT NOW()
```

### Table 5: ngo_demands
```sql
id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4()
ngo_id                  UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE
food_category           TEXT NOT NULL
requested_quantity      INTEGER NOT NULL CHECK (> 0)
remaining_quantity      INTEGER NOT NULL CHECK (>= 0)
required_by             TIMESTAMPTZ
preferred_pickup_window JSONB
demand_status           TEXT DEFAULT 'active' CHECK (... IN ('active','partially_fulfilled','fulfilled','expired','cancelled'))
created_at              TIMESTAMPTZ DEFAULT NOW()
CONSTRAINT: remaining_quantity <= requested_quantity
```

### Table 6: donations
```sql
id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4()
donor_id            UUID NOT NULL REFERENCES donor_profiles(id) ON DELETE RESTRICT
food_name           TEXT NOT NULL
description         TEXT
food_category       TEXT NOT NULL
quantity            INTEGER NOT NULL CHECK (> 0)
unit                TEXT NOT NULL DEFAULT 'meals'
preparation_time    TIMESTAMPTZ
pickup_deadline     TIMESTAMPTZ NOT NULL
storage_conditions  TEXT
packaging_status    TEXT
pickup_address      TEXT NOT NULL
city                TEXT NOT NULL DEFAULT 'Lahore'
latitude / longitude NUMERIC(10,7)
image_url           TEXT
status              TEXT DEFAULT 'draft' CHECK (... IN ('draft','available','partially_allocated',
                    'fully_allocated','in_rescue','completed','cancelled','expired'))
created_at          TIMESTAMPTZ DEFAULT NOW()
updated_at          TIMESTAMPTZ DEFAULT NOW()
```

### Table 7: matches
```sql
id                UUID PRIMARY KEY DEFAULT uuid_generate_v4()
donation_id       UUID NOT NULL REFERENCES donations(id) ON DELETE RESTRICT
ngo_id            UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE RESTRICT
demand_id         UUID REFERENCES ngo_demands(id) ON DELETE SET NULL
allocated_quantity INTEGER NOT NULL CHECK (> 0)
matching_score    NUMERIC(5,2)
match_reason      JSONB
status            TEXT DEFAULT 'suggested' CHECK (... IN ('suggested','offered','accepted',
                  'rejected','cancelled','collected','delivered'))
rejection_reason  TEXT
accepted_at       TIMESTAMPTZ
created_at        TIMESTAMPTZ DEFAULT NOW()
```

### Table 8: assignments
```sql
id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4()
match_id            UUID NOT NULL REFERENCES matches(id) ON DELETE RESTRICT
donation_id         UUID NOT NULL REFERENCES donations(id) ON DELETE RESTRICT
volunteer_id        UUID NOT NULL REFERENCES volunteer_profiles(id) ON DELETE RESTRICT
pickup_status       TEXT DEFAULT 'pending' CHECK (... IN ('pending','accepted','rejected',
                    'pickup_in_progress','picked_up','cancelled','failed'))
delivery_status     TEXT DEFAULT 'pending' CHECK (... IN ('pending','delivery_in_progress','delivered','failed'))
assigned_at         TIMESTAMPTZ DEFAULT NOW()
accepted_at         TIMESTAMPTZ
pickup_at           TIMESTAMPTZ
delivered_at        TIMESTAMPTZ
cancellation_reason TEXT
reassigned_from     UUID REFERENCES assignments(id)
created_at          TIMESTAMPTZ DEFAULT NOW()
```

### Table 9: safety_checks
```sql
id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4()
donation_id                 UUID NOT NULL REFERENCES donations(id) ON DELETE RESTRICT
checked_by                  UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT
preparation_time_confirmed  BOOLEAN DEFAULT FALSE
storage_confirmed           BOOLEAN DEFAULT FALSE
packaging_confirmed         BOOLEAN DEFAULT FALSE
contamination_check_passed  BOOLEAN DEFAULT FALSE
notes                       TEXT
review_status               TEXT DEFAULT 'pending' CHECK (... IN ('pending','approved','flagged'))
created_at                  TIMESTAMPTZ DEFAULT NOW()
```

### Table 10: delivery_confirmations
```sql
id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4()
assignment_id           UUID NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT  UNIQUE
confirmation_code_hash  TEXT NOT NULL
verified_at             TIMESTAMPTZ
verified_by             UUID REFERENCES profiles(id) ON DELETE SET NULL
delivered_quantity      INTEGER CHECK (>= 0)
recipient_organization  TEXT
notes                   TEXT
created_at              TIMESTAMPTZ DEFAULT NOW()
```

### Table 11: rescue_events
Append-only audit trail. Never updated after insert.

```sql
id            UUID PRIMARY KEY DEFAULT uuid_generate_v4()
donation_id   UUID REFERENCES donations(id) ON DELETE SET NULL
match_id      UUID REFERENCES matches(id) ON DELETE SET NULL
assignment_id UUID REFERENCES assignments(id) ON DELETE SET NULL
actor_id      UUID REFERENCES profiles(id) ON DELETE SET NULL
event_type    TEXT NOT NULL
description   TEXT NOT NULL
metadata      JSONB
created_at    TIMESTAMPTZ DEFAULT NOW()
```

---

## RLS Architecture

### Core Pattern
All cross-table role checks use `get_my_role()`:

```sql
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS TEXT AS $$
  SELECT COALESCE(
    auth.jwt() -> 'user_metadata' ->> 'role',
    auth.jwt() -> 'app_metadata' ->> 'role'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;
```

This avoids the infinite recursion that occurs when a `profiles` policy queries the `profiles` table.

### Role Sync Trigger
When a profile is inserted or the role column is updated, the role is written into `auth.users.raw_user_meta_data` so `get_my_role()` returns the correct value from the JWT:

```sql
CREATE OR REPLACE FUNCTION sync_role_to_jwt()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE auth.users
  SET raw_user_meta_data =
    COALESCE(raw_user_meta_data, '{}'::jsonb) ||
    jsonb_build_object('role', NEW.role)
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Policy Summary by Table

| Table | Owner policy | Admin policy | Cross-role read |
|-------|-------------|--------------|-----------------|
| profiles | `auth.uid() = id` | `get_my_role() = 'admin'` | — |
| donor_profiles | `user_id = auth.uid()` | `get_my_role() = 'admin'` | — |
| ngo_profiles | `user_id = auth.uid()` | `get_my_role() = 'admin'` | verified NGOs visible to all authenticated |
| volunteer_profiles | `user_id = auth.uid()` | `get_my_role() = 'admin'` | — |
| ngo_demands | ngo_id via ngo_profiles | `get_my_role() = 'admin'` | active demands readable by donor/volunteer |
| donations | donor_id via donor_profiles | `get_my_role() = 'admin'` | available/partial readable by ngo; assigned readable by volunteer |
| matches | donation owner + ngo owner | `get_my_role() = 'admin'` | volunteer sees assigned matches |
| assignments | volunteer owner | `get_my_role() = 'admin'` | donor + ngo see their related assignments |
| safety_checks | related parties | `get_my_role() = 'admin'` | — |
| delivery_confirmations | related parties | `get_my_role() = 'admin'` | — |
| rescue_events | related parties | `get_my_role() = 'admin'` | INSERT open to all authenticated |

---

## RPC Architecture

All state-changing operations use `SECURITY DEFINER` RPCs. The client never does direct INSERT/UPDATE for transactional operations.

### accept_match(p_match_id, p_ngo_user_id) → JSONB
1. Resolve caller's `ngo_profiles.id` from `p_ngo_user_id`
2. Lock match row with `FOR UPDATE`
3. Verify match belongs to caller's NGO
4. Verify match status is `suggested` or `offered`
5. Lock donation row with `FOR UPDATE`
6. Sum existing accepted allocations (excluding this match)
7. Reject if `allocated_quantity > remaining`
8. Update match → `accepted`, donation → `partially_allocated` or `fully_allocated`
9. Reduce linked ngo_demand.remaining_quantity if demand_id present
10. Insert rescue_event `match_accepted`
11. Return `{success, match_id, allocated_quantity, remaining_quantity}`

### cancel_match(p_match_id, p_user_id, p_reason) → JSONB
1. Lock match row
2. Validate status is cancellable
3. Set match → `cancelled`
4. Recalculate total accepted allocations for the donation
5. Set donation status to `available`, `partially_allocated`, or `fully_allocated`
6. Insert rescue_event `match_cancelled`

### get_donation_allocation(p_donation_id) → JSONB
Returns `{total_quantity, allocated_quantity, remaining_quantity, accepted_matches[]}` without any RLS-sensitive joins that could cause coercion errors.

### verify_delivery(p_assignment_id, p_confirmation_code, p_verified_by, p_delivered_qty, p_notes) → JSONB
1. Hash submitted code: `encode(digest(code, 'sha256'), 'hex')`
2. Fetch stored hash from delivery_confirmations
3. Return error if not found, already verified, or hash mismatch
4. Fetch match_id and donation_id from assignments **before** any UPDATE
5. Mark delivery_confirmations verified
6. Set assignment delivery_status → `delivered`
7. Set match → `delivered`
8. If no pending matches remain → donation → `completed`
9. Insert rescue_event `delivery_verified`

---

## Matching Engine (Client-Side, Deterministic)

Lives in `src/services/matching.service.ts`. No AI dependency.

```
score = (demandFit    × 0.35)
      + (capacity     × 0.25)
      + (pickup       × 0.20)
      + (category     × 0.10)
      + (proximity    × 0.10)
```

Each component returns 0–100. Final score is 0.0–1.0. Only NGOs scoring ≥ 0.30 are returned. Results sorted descending by score.

NGOs with an existing accepted/collected/delivered match for the same donation are excluded from recommendations.

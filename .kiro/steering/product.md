# FoodRescue — Product Overview

## Tagline
Rescue More. Waste Less. Feed More.

## What It Is
FoodRescue is a food rescue coordination platform that connects surplus food donors with NGOs, managed by volunteers and overseen by administrators. Its core differentiator is **Adaptive Rescue Coordination** — the platform manages the entire rescue lifecycle, including when the original plan fails (volunteer cancels, partial allocation, deadline expires).

## The Problem
Surplus edible food and food insecurity coexist. Restaurants, bakeries, wedding halls, and caterers generate surplus food daily. NGOs need that food for their communities. The coordination gap — who has what, who needs what, who can pick it up, what happens when a pickup fails — is what FoodRescue solves.

---

## Four Stakeholder Roles

### 1. Donor
Organizations that generate surplus food.

- **Types:** restaurant, bakery, wedding_hall, caterer, other
- **Can do:** Create donations, view matching recommendations, track rescue status, view impact metrics
- **Key pages:** DonorDashboard, CreateDonation, MyDonations, DonationDetail, DonorImpact

### 2. NGO
Welfare organizations that receive and distribute food.

- **Verification:** Admin-controlled (pending → verified → rejected)
- **Can do:** Publish food demands, browse available donations, accept full or partial quantities, reject with reason, track incoming deliveries, confirm receipt
- **Key pages:** NgoDashboard (handles overview, demands, accepted donations, history)
- **Demo orgs are flagged:** `is_demo = true` on `ngo_profiles`

### 3. Volunteer
Community members who perform pickups and deliveries.

- **Availability states:** available → assigned → available (cycle)
- **Can do:** Accept assignments, confirm pickup, deliver to NGO, verify handover via confirmation code
- **Key pages:** VolunteerDashboard

### 4. Admin
Platform operators with full oversight.

- **Provisioned separately** — never through public registration
- **Can do:** Verify/reject NGOs, monitor all donations and rescues, reassign failed pickups, review safety records, view complete audit trail and impact analytics
- **Key pages:** AdminDashboard
- **Authorization:** Server-side RLS + `get_my_role() = 'admin'` — not just hidden UI

---

## Four-Stage Rescue Lifecycle

```
1. LISTING
   Donor creates donation (status: available)
   System calculates matching score for verified NGOs

2. ALLOCATION
   NGO accepts full or partial quantity (status: partially_allocated / fully_allocated)
   Remaining quantity stays visible and re-matchable
   Quantity integrity enforced by accept_match() RPC with row-level locking

3. RESCUE
   Volunteer assigned → accepts → confirms pickup → delivers (status: in_rescue)
   If volunteer cancels: assignment marked cancelled, volunteer freed, admin reassigns
   Confirmation code (SHA-256 hashed) generated on assignment acceptance

4. VERIFICATION
   NGO enters confirmation code → verify_delivery() RPC validates hash
   delivered_quantity recorded, rescue_events logged
   Donation marked completed only after all accepted matches delivered
```

### Failure Recovery (Signature Feature)
- **Partial allocation:** Remaining quantity triggers new recommendations for other NGOs
- **Volunteer cancels:** Assignment cancelled → volunteer availability restored → admin sees in Failed Rescues → reassignment creates new assignment with `reassigned_from` link
- **Deadline expires:** Donation flagged expired, no new allocations allowed, history preserved

---

## Audit Trail
Every state change writes a row to `rescue_events`:
- `event_type`: donation_created, match_accepted, match_cancelled, assignment_accepted, assignment_cancelled, volunteer_reassigned, pickup_confirmed, delivery_verified
- Linked to `donation_id`, `match_id`, `assignment_id`, `actor_id`

## Demo Scenario (Hero Test)
1. donor1 — 120-meal donation (Wedding Biryani & Karahi)
2. ngo1 (Community Care Foundation) — accepts 70 meals
3. ngo2 (Hope Welfare Network) — offered remaining 50 meals
4. volunteer1 (Ahmed Khan) — accepts pickup, then cancels
5. Admin reassigns to volunteer2 (Fatima Ali)
6. volunteer2 confirms pickup → delivers → enters code
7. ngo1 verifies with code → 70 meals confirmed delivered
8. Impact dashboard updates with real completed data

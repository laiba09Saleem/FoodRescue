-- ============================================================
-- FoodRescue MVP — Initial Schema
-- Migration 001: Core tables
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. PROFILES — All platform users
-- ============================================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('donor', 'ngo', 'volunteer', 'admin')),
  avatar_url TEXT,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index on role for dashboard queries
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_email ON profiles(email);

-- ============================================================
-- 2. DONOR_PROFILES
-- ============================================================
CREATE TABLE donor_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  organization_name TEXT,
  donor_type TEXT CHECK (donor_type IN ('restaurant', 'bakery', 'wedding_hall', 'caterer', 'other')),
  address TEXT,
  city TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_donor_user UNIQUE (user_id)
);

CREATE INDEX idx_donor_profiles_user ON donor_profiles(user_id);
CREATE INDEX idx_donor_profiles_city ON donor_profiles(city);

-- ============================================================
-- 3. NGO_PROFILES
-- ============================================================
CREATE TABLE ngo_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  organization_name TEXT NOT NULL,
  registration_number TEXT,
  description TEXT,
  address TEXT,
  city TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  receiving_capacity INTEGER CHECK (receiving_capacity >= 0),
  preferred_food_categories JSONB DEFAULT '[]',
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ngo_user UNIQUE (user_id)
);

CREATE INDEX idx_ngo_profiles_user ON ngo_profiles(user_id);
CREATE INDEX idx_ngo_profiles_verification ON ngo_profiles(verification_status);
CREATE INDEX idx_ngo_profiles_city ON ngo_profiles(city);

-- ============================================================
-- 4. VOLUNTEER_PROFILES
-- ============================================================
CREATE TABLE volunteer_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  city TEXT,
  address TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'unavailable', 'assigned')),
  transport_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_volunteer_user UNIQUE (user_id)
);

CREATE INDEX idx_volunteer_profiles_user ON volunteer_profiles(user_id);
CREATE INDEX idx_volunteer_profiles_availability ON volunteer_profiles(availability_status);

-- ============================================================
-- 5. NGO_DEMANDS
-- ============================================================
CREATE TABLE ngo_demands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE,
  food_category TEXT NOT NULL,
  requested_quantity INTEGER NOT NULL CHECK (requested_quantity > 0),
  remaining_quantity INTEGER NOT NULL CHECK (remaining_quantity >= 0),
  required_by TIMESTAMPTZ,
  preferred_pickup_window JSONB,
  demand_status TEXT NOT NULL DEFAULT 'active' CHECK (demand_status IN ('active', 'partially_fulfilled', 'fulfilled', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_remaining_lte_requested CHECK (remaining_quantity <= requested_quantity)
);

CREATE INDEX idx_ngo_demands_ngo ON ngo_demands(ngo_id);
CREATE INDEX idx_ngo_demands_status ON ngo_demands(demand_status);
CREATE INDEX idx_ngo_demands_category ON ngo_demands(food_category);

-- ============================================================
-- 6. DONATIONS
-- ============================================================
CREATE TABLE donations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  donor_id UUID NOT NULL REFERENCES donor_profiles(id) ON DELETE RESTRICT,
  food_name TEXT NOT NULL,
  description TEXT,
  food_category TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'meals',
  preparation_time TIMESTAMPTZ,
  pickup_deadline TIMESTAMPTZ NOT NULL,
  storage_conditions TEXT,
  packaging_status TEXT,
  pickup_address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Lahore',
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'available', 'partially_allocated', 'fully_allocated', 'in_rescue', 'completed', 'cancelled', 'expired')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donations_donor ON donations(donor_id);
CREATE INDEX idx_donations_status ON donations(status);
CREATE INDEX idx_donations_city ON donations(city);
CREATE INDEX idx_donations_deadline ON donations(pickup_deadline);
CREATE INDEX idx_donations_category ON donations(food_category);

-- ============================================================
-- 7. MATCHES
-- ============================================================
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE RESTRICT,
  ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE RESTRICT,
  demand_id UUID REFERENCES ngo_demands(id) ON DELETE SET NULL,
  allocated_quantity INTEGER NOT NULL CHECK (allocated_quantity > 0),
  matching_score NUMERIC(5, 2),
  match_reason JSONB,
  status TEXT NOT NULL DEFAULT 'suggested' CHECK (
    status IN ('suggested', 'offered', 'accepted', 'rejected', 'cancelled', 'collected', 'delivered')
  ),
  rejection_reason TEXT,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_matches_donation ON matches(donation_id);
CREATE INDEX idx_matches_ngo ON matches(ngo_id);
CREATE INDEX idx_matches_status ON matches(status);

-- ============================================================
-- 8. ASSIGNMENTS
-- ============================================================
CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE RESTRICT,
  donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE RESTRICT,
  volunteer_id UUID NOT NULL REFERENCES volunteer_profiles(id) ON DELETE RESTRICT,
  pickup_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    pickup_status IN ('pending', 'accepted', 'rejected', 'pickup_in_progress', 'picked_up', 'cancelled', 'failed')
  ),
  delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    delivery_status IN ('pending', 'delivery_in_progress', 'delivered', 'failed')
  ),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  pickup_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  reassigned_from UUID REFERENCES assignments(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_assignments_match ON assignments(match_id);
CREATE INDEX idx_assignments_donation ON assignments(donation_id);
CREATE INDEX idx_assignments_volunteer ON assignments(volunteer_id);
CREATE INDEX idx_assignments_pickup_status ON assignments(pickup_status);

-- ============================================================
-- 9. SAFETY_CHECKS
-- ============================================================
CREATE TABLE safety_checks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE RESTRICT,
  checked_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  preparation_time_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  storage_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  packaging_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  contamination_check_passed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_safety_checks_donation ON safety_checks(donation_id);
CREATE INDEX idx_safety_checks_status ON safety_checks(review_status);

-- ============================================================
-- 10. DELIVERY_CONFIRMATIONS
-- ============================================================
CREATE TABLE delivery_confirmations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT,
  confirmation_code_hash TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  delivered_quantity INTEGER CHECK (delivered_quantity >= 0),
  recipient_organization TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_assignment_confirmation UNIQUE (assignment_id)
);

CREATE INDEX idx_delivery_confirmations_assignment ON delivery_confirmations(assignment_id);

-- ============================================================
-- 11. RESCUE_EVENTS — Audit trail
-- ============================================================
CREATE TABLE rescue_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
  match_id UUID REFERENCES matches(id) ON DELETE SET NULL,
  assignment_id UUID REFERENCES assignments(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rescue_events_donation ON rescue_events(donation_id);
CREATE INDEX idx_rescue_events_match ON rescue_events(match_id);
CREATE INDEX idx_rescue_events_assignment ON rescue_events(assignment_id);
CREATE INDEX idx_rescue_events_type ON rescue_events(event_type);
CREATE INDEX idx_rescue_events_created ON rescue_events(created_at DESC);

-- ============================================================
-- Auto-update updated_at trigger
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_donations_updated_at
  BEFORE UPDATE ON donations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

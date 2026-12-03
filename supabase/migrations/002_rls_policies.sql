-- ============================================================
-- FoodRescue MVP — Row Level Security Policies
-- Migration 002: RLS on all tables
-- ============================================================
-- FIX: Use auth.jwt() to check role instead of querying profiles table.
-- Querying profiles inside a profiles policy causes infinite recursion.
-- The role is stored in auth.users.raw_user_meta_data by our trigger.
-- ============================================================

-- Helper: get current user's role from JWT metadata (no recursion)
-- Usage: get_my_role() = 'admin'
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS TEXT AS $$
  SELECT COALESCE(
    auth.jwt() -> 'user_metadata' ->> 'role',
    auth.jwt() -> 'app_metadata' ->> 'role'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================
-- Enable RLS on all tables
-- ============================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE donor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_demands ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE rescue_events ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- PROFILES
-- No self-referencing queries here — use auth.uid() and get_my_role()
-- ============================================================

CREATE POLICY "profiles_select_own"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Admins read all profiles — role from JWT, NOT from profiles table
CREATE POLICY "profiles_select_admin"
  ON profiles FOR SELECT
  USING (get_my_role() = 'admin');

-- ============================================================
-- DONOR_PROFILES
-- ============================================================

CREATE POLICY "donor_profiles_own"
  ON donor_profiles FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "donor_profiles_admin"
  ON donor_profiles FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- NGO_PROFILES
-- ============================================================

CREATE POLICY "ngo_profiles_own"
  ON ngo_profiles FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Verified NGOs visible to donors and volunteers for matching
CREATE POLICY "ngo_profiles_verified_visible"
  ON ngo_profiles FOR SELECT
  USING (
    verification_status = 'verified'
    AND get_my_role() IN ('donor', 'volunteer', 'ngo')
  );

CREATE POLICY "ngo_profiles_admin"
  ON ngo_profiles FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- VOLUNTEER_PROFILES
-- ============================================================

CREATE POLICY "volunteer_profiles_own"
  ON volunteer_profiles FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "volunteer_profiles_admin"
  ON volunteer_profiles FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- NGO_DEMANDS
-- ============================================================

CREATE POLICY "ngo_demands_own_ngo"
  ON ngo_demands FOR ALL
  USING (
    ngo_id IN (SELECT id FROM ngo_profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    ngo_id IN (SELECT id FROM ngo_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "ngo_demands_read_donor_volunteer"
  ON ngo_demands FOR SELECT
  USING (
    demand_status = 'active'
    AND get_my_role() IN ('donor', 'volunteer')
  );

CREATE POLICY "ngo_demands_admin"
  ON ngo_demands FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- DONATIONS
-- ============================================================

CREATE POLICY "donations_own_donor"
  ON donations FOR ALL
  USING (
    donor_id IN (SELECT id FROM donor_profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    donor_id IN (SELECT id FROM donor_profiles WHERE user_id = auth.uid())
  );

-- NGOs can read available/partially allocated donations
CREATE POLICY "donations_read_ngo"
  ON donations FOR SELECT
  USING (
    status IN ('available', 'partially_allocated', 'fully_allocated', 'in_rescue')
    AND get_my_role() = 'ngo'
  );

-- Volunteers can read donations they are assigned to
CREATE POLICY "donations_read_volunteer_assigned"
  ON donations FOR SELECT
  USING (
    get_my_role() = 'volunteer'
    AND EXISTS (
      SELECT 1 FROM assignments a
      JOIN volunteer_profiles vp ON a.volunteer_id = vp.id
      WHERE a.donation_id = donations.id
        AND vp.user_id = auth.uid()
    )
  );

CREATE POLICY "donations_admin"
  ON donations FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- MATCHES
-- ============================================================

CREATE POLICY "matches_read_donor"
  ON matches FOR SELECT
  USING (
    donation_id IN (
      SELECT d.id FROM donations d
      JOIN donor_profiles dp ON d.donor_id = dp.id
      WHERE dp.user_id = auth.uid()
    )
  );

CREATE POLICY "matches_own_ngo"
  ON matches FOR ALL
  USING (
    ngo_id IN (SELECT id FROM ngo_profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    ngo_id IN (SELECT id FROM ngo_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "matches_read_volunteer_assigned"
  ON matches FOR SELECT
  USING (
    get_my_role() = 'volunteer'
    AND EXISTS (
      SELECT 1 FROM assignments a
      JOIN volunteer_profiles vp ON a.volunteer_id = vp.id
      WHERE a.match_id = matches.id
        AND vp.user_id = auth.uid()
    )
  );

CREATE POLICY "matches_admin"
  ON matches FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- ASSIGNMENTS
-- ============================================================

CREATE POLICY "assignments_own_volunteer"
  ON assignments FOR ALL
  USING (
    volunteer_id IN (SELECT id FROM volunteer_profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    volunteer_id IN (SELECT id FROM volunteer_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "assignments_read_donor"
  ON assignments FOR SELECT
  USING (
    donation_id IN (
      SELECT d.id FROM donations d
      JOIN donor_profiles dp ON d.donor_id = dp.id
      WHERE dp.user_id = auth.uid()
    )
  );

CREATE POLICY "assignments_read_ngo"
  ON assignments FOR SELECT
  USING (
    match_id IN (
      SELECT m.id FROM matches m
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "assignments_admin"
  ON assignments FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- SAFETY_CHECKS
-- ============================================================

CREATE POLICY "safety_checks_read_related"
  ON safety_checks FOR SELECT
  USING (
    donation_id IN (
      SELECT d.id FROM donations d
      JOIN donor_profiles dp ON d.donor_id = dp.id
      WHERE dp.user_id = auth.uid()
    )
    OR donation_id IN (
      SELECT a.donation_id FROM assignments a
      JOIN volunteer_profiles vp ON a.volunteer_id = vp.id
      WHERE vp.user_id = auth.uid()
    )
    OR donation_id IN (
      SELECT d.id FROM donations d
      JOIN matches m ON d.id = m.donation_id
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "safety_checks_insert_volunteer"
  ON safety_checks FOR INSERT
  WITH CHECK (checked_by = auth.uid());

CREATE POLICY "safety_checks_admin"
  ON safety_checks FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- DELIVERY_CONFIRMATIONS
-- ============================================================

CREATE POLICY "delivery_confirmations_read_related"
  ON delivery_confirmations FOR SELECT
  USING (
    assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN volunteer_profiles vp ON a.volunteer_id = vp.id
      WHERE vp.user_id = auth.uid()
    )
    OR assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN matches m ON a.match_id = m.id
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
    OR assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN donations d ON a.donation_id = d.id
      JOIN donor_profiles dp ON d.donor_id = dp.id
      WHERE dp.user_id = auth.uid()
    )
  );

CREATE POLICY "delivery_confirmations_insert"
  ON delivery_confirmations FOR INSERT
  WITH CHECK (
    assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN volunteer_profiles vp ON a.volunteer_id = vp.id
      WHERE vp.user_id = auth.uid()
    )
    OR assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN matches m ON a.match_id = m.id
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "delivery_confirmations_update"
  ON delivery_confirmations FOR UPDATE
  USING (
    assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN matches m ON a.match_id = m.id
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "delivery_confirmations_admin"
  ON delivery_confirmations FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ============================================================
-- RESCUE_EVENTS (append-only audit trail)
-- ============================================================

CREATE POLICY "rescue_events_read_related"
  ON rescue_events FOR SELECT
  USING (
    donation_id IN (
      SELECT d.id FROM donations d
      JOIN donor_profiles dp ON d.donor_id = dp.id
      WHERE dp.user_id = auth.uid()
    )
    OR match_id IN (
      SELECT m.id FROM matches m
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
    OR assignment_id IN (
      SELECT a.id FROM assignments a
      JOIN volunteer_profiles vp ON a.volunteer_id = vp.id
      WHERE vp.user_id = auth.uid()
    )
    OR get_my_role() = 'admin'
  );

CREATE POLICY "rescue_events_insert_authenticated"
  ON rescue_events FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================
-- TRIGGER: sync role to user_metadata on profile insert
-- So get_my_role() works correctly from JWT
-- ============================================================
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

CREATE TRIGGER trg_sync_role_to_jwt
  AFTER INSERT OR UPDATE OF role ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION sync_role_to_jwt();

-- ============================================================
-- FoodRescue MVP — Phase 1: Security Hardening & Admin Fix
-- Migration 006
-- ============================================================

-- 1. Fix get_my_role() with SECURITY DEFINER + safe fallback to profiles
-- Prevents empty Admin dashboards when JWT metadata is stale/missing
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS TEXT AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid() AND account_status = 'active'),
    auth.jwt() -> 'user_metadata' ->> 'role',
    auth.jwt() -> 'app_metadata' ->> 'role'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- 2. Prevent public registration as 'admin' & prevent privilege escalation on profiles
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (
    auth.uid() = id
    AND role IN ('donor', 'ngo', 'volunteer')
    AND account_status = 'active'
  );

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND account_status = (SELECT p.account_status FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Allow admins to update any profile (e.g., suspend/activate)
DROP POLICY IF EXISTS "profiles_update_admin" ON profiles;
CREATE POLICY "profiles_update_admin"
  ON profiles FOR UPDATE
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- 3. Prevent Donors & NGOs from self-verifying or tampering with verification_status / is_demo
DROP POLICY IF EXISTS "donor_profiles_own" ON donor_profiles;
CREATE POLICY "donor_profiles_select_own"
  ON donor_profiles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "donor_profiles_insert_own"
  ON donor_profiles FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND verification_status = 'pending'
  );

CREATE POLICY "donor_profiles_update_own"
  ON donor_profiles FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND verification_status = (SELECT dp.verification_status FROM public.donor_profiles dp WHERE dp.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "ngo_profiles_own" ON ngo_profiles;
CREATE POLICY "ngo_profiles_select_own"
  ON ngo_profiles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "ngo_profiles_insert_own"
  ON ngo_profiles FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND verification_status = 'pending'
    AND is_demo = FALSE
  );

CREATE POLICY "ngo_profiles_update_own"
  ON ngo_profiles FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND verification_status = (SELECT np.verification_status FROM public.ngo_profiles np WHERE np.user_id = auth.uid())
    AND is_demo = (SELECT np.is_demo FROM public.ngo_profiles np WHERE np.user_id = auth.uid())
  );

-- 4. Tighten rescue_events insert: actor_id must match auth.uid() (or be NULL only from SECURITY DEFINER triggers/RPCs)
DROP POLICY IF EXISTS "rescue_events_insert_authenticated" ON rescue_events;
CREATE POLICY "rescue_events_insert_authenticated"
  ON rescue_events FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (actor_id IS NULL OR actor_id = auth.uid())
  );

-- 5. Harden SECURITY DEFINER RPCs: enforce auth.uid() ownership & SET search_path
CREATE OR REPLACE FUNCTION accept_match(
  p_match_id     UUID,
  p_ngo_user_id  UUID
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid    UUID := auth.uid();
  v_donation_id   UUID;
  v_allocated_qty INTEGER;
  v_donation_qty  INTEGER;
  v_already_taken INTEGER := 0;
  v_remaining     INTEGER;
  v_match_ngo_id  UUID;
  v_caller_ngo_id UUID;
  v_match_status  TEXT;
  v_demand_id     UUID;
  v_result        JSONB;
BEGIN
  IF v_caller_uid IS NULL OR v_caller_uid != p_ngo_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized caller');
  END IF;

  SELECT id INTO v_caller_ngo_id
  FROM ngo_profiles WHERE user_id = v_caller_uid;

  IF v_caller_ngo_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'NGO profile not found');
  END IF;

  SELECT donation_id, allocated_quantity, status, ngo_id, demand_id
  INTO v_donation_id, v_allocated_qty, v_match_status, v_match_ngo_id, v_demand_id
  FROM matches WHERE id = p_match_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Match not found');
  END IF;

  IF v_match_ngo_id != v_caller_ngo_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  IF v_match_status NOT IN ('suggested', 'offered') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cannot accept in status: ' || v_match_status);
  END IF;

  SELECT quantity INTO v_donation_qty
  FROM donations WHERE id = v_donation_id FOR UPDATE;

  SELECT COALESCE(SUM(allocated_quantity), 0)
  INTO v_already_taken
  FROM matches
  WHERE donation_id = v_donation_id
    AND status IN ('accepted', 'collected', 'delivered')
    AND id != p_match_id;

  v_remaining := v_donation_qty - v_already_taken;

  IF v_allocated_qty > v_remaining THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Quantity exceeds available',
      'available', v_remaining,
      'requested', v_allocated_qty
    );
  END IF;

  UPDATE matches SET status = 'accepted', accepted_at = NOW()
  WHERE id = p_match_id;

  v_already_taken := v_already_taken + v_allocated_qty;

  IF v_already_taken >= v_donation_qty THEN
    UPDATE donations SET status = 'fully_allocated' WHERE id = v_donation_id;
  ELSE
    UPDATE donations SET status = 'partially_allocated' WHERE id = v_donation_id;
  END IF;

  IF v_demand_id IS NOT NULL THEN
    UPDATE ngo_demands
    SET remaining_quantity = GREATEST(0, remaining_quantity - v_allocated_qty)
    WHERE id = v_demand_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM assignments
    WHERE match_id = p_match_id
      AND pickup_status NOT IN ('cancelled', 'rejected', 'failed')
  ) THEN
    INSERT INTO assignments(match_id, donation_id, volunteer_id, pickup_status, delivery_status)
    VALUES(p_match_id, v_donation_id, NULL, 'pending', 'pending');
  END IF;

  INSERT INTO rescue_events(donation_id, match_id, actor_id, event_type, description, metadata)
  VALUES(
    v_donation_id, p_match_id, v_caller_uid,
    'match_accepted', 'NGO accepted match allocation',
    jsonb_build_object(
      'allocated_quantity', v_allocated_qty,
      'remaining_quantity', v_remaining - v_allocated_qty
    )
  );

  SELECT jsonb_build_object(
    'success', true,
    'match_id', p_match_id,
    'allocated_quantity', v_allocated_qty,
    'remaining_quantity', v_remaining - v_allocated_qty
  ) INTO v_result;

  RETURN v_result;

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- 6. Harden cancel_match with ownership check
CREATE OR REPLACE FUNCTION cancel_match(
  p_match_id UUID,
  p_user_id  UUID,
  p_reason   TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid     UUID := auth.uid();
  v_donation_id    UUID;
  v_ngo_id         UUID;
  v_allocated_qty  INTEGER;
  v_donation_qty   INTEGER;
  v_total_accepted INTEGER := 0;
  v_match_status   TEXT;
  v_is_authorized  BOOLEAN := FALSE;
BEGIN
  IF v_caller_uid IS NULL OR v_caller_uid != p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized caller');
  END IF;

  SELECT donation_id, ngo_id, allocated_quantity, status
  INTO v_donation_id, v_ngo_id, v_allocated_qty, v_match_status
  FROM matches WHERE id = p_match_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Match not found');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = v_caller_uid AND role = 'admin'
  ) OR EXISTS (
    SELECT 1 FROM ngo_profiles WHERE id = v_ngo_id AND user_id = v_caller_uid
  ) OR EXISTS (
    SELECT 1 FROM donations d JOIN donor_profiles dp ON d.donor_id = dp.id
    WHERE d.id = v_donation_id AND dp.user_id = v_caller_uid
  ) INTO v_is_authorized;

  IF NOT v_is_authorized THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  IF v_match_status NOT IN ('accepted', 'offered', 'suggested') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cannot cancel in status: ' || v_match_status);
  END IF;

  UPDATE matches
  SET status = 'cancelled', rejection_reason = p_reason
  WHERE id = p_match_id;

  SELECT COALESCE(SUM(allocated_quantity), 0)
  INTO v_total_accepted
  FROM matches
  WHERE donation_id = v_donation_id
    AND status IN ('accepted', 'collected', 'delivered');

  SELECT quantity INTO v_donation_qty
  FROM donations WHERE id = v_donation_id;

  IF v_total_accepted = 0 THEN
    UPDATE donations SET status = 'available' WHERE id = v_donation_id;
  ELSIF v_total_accepted < v_donation_qty THEN
    UPDATE donations SET status = 'partially_allocated' WHERE id = v_donation_id;
  ELSE
    UPDATE donations SET status = 'fully_allocated' WHERE id = v_donation_id;
  END IF;

  INSERT INTO rescue_events(donation_id, match_id, actor_id, event_type, description, metadata)
  VALUES(
    v_donation_id, p_match_id, v_caller_uid,
    'match_cancelled', 'Match allocation cancelled',
    jsonb_build_object('released_quantity', v_allocated_qty, 'reason', p_reason)
  );

  RETURN jsonb_build_object('success', true, 'released_quantity', v_allocated_qty);

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- 7. Harden confirm_pickup with auth.uid() check
CREATE OR REPLACE FUNCTION confirm_pickup(
  p_assignment_id     UUID,
  p_volunteer_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid    UUID := auth.uid();
  v_volunteer_id  UUID;
  v_assign_vol_id UUID;
  v_match_id      UUID;
  v_donation_id   UUID;
  v_pickup_status TEXT;
BEGIN
  IF v_caller_uid IS NULL OR v_caller_uid != p_volunteer_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized caller');
  END IF;

  SELECT id INTO v_volunteer_id
  FROM volunteer_profiles WHERE user_id = v_caller_uid;

  IF v_volunteer_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Volunteer profile not found');
  END IF;

  SELECT volunteer_id, match_id, donation_id, pickup_status
  INTO v_assign_vol_id, v_match_id, v_donation_id, v_pickup_status
  FROM assignments WHERE id = p_assignment_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Assignment not found');
  END IF;

  IF v_assign_vol_id != v_volunteer_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  IF v_pickup_status NOT IN ('accepted', 'pickup_in_progress') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cannot confirm pickup in status: ' || v_pickup_status);
  END IF;

  UPDATE assignments
  SET pickup_status   = 'picked_up',
      pickup_at       = NOW(),
      delivery_status = 'delivery_in_progress'
  WHERE id = p_assignment_id;

  UPDATE matches
  SET status = 'collected'
  WHERE id = v_match_id;

  UPDATE donations
  SET status = 'in_rescue'
  WHERE id = v_donation_id
    AND status IN ('partially_allocated', 'fully_allocated');

  INSERT INTO rescue_events(donation_id, match_id, assignment_id, actor_id, event_type, description)
  VALUES(
    v_donation_id, v_match_id, p_assignment_id, v_caller_uid,
    'pickup_confirmed', 'Volunteer confirmed pickup from donor'
  );

  RETURN jsonb_build_object('success', true, 'assignment_id', p_assignment_id);

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- 8. Harden verify_delivery with auth.uid() & assignment ownership check
CREATE OR REPLACE FUNCTION verify_delivery(
  p_assignment_id     UUID,
  p_confirmation_code TEXT,
  p_verified_by       UUID,
  p_delivered_qty     INTEGER,
  p_notes             TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid    UUID := auth.uid();
  v_code_hash     TEXT;
  v_stored_hash   TEXT;
  v_verified_at   TIMESTAMPTZ;
  v_match_id      UUID;
  v_donation_id   UUID;
  v_volunteer_id  UUID;
  v_pending_count INTEGER := 0;
  v_is_authorized BOOLEAN := FALSE;
BEGIN
  IF v_caller_uid IS NULL OR v_caller_uid != p_verified_by THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized caller');
  END IF;

  IF p_delivered_qty IS NULL OR p_delivered_qty <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Delivered quantity must be greater than zero');
  END IF;

  SELECT match_id, donation_id, volunteer_id
  INTO v_match_id, v_donation_id, v_volunteer_id
  FROM assignments WHERE id = p_assignment_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Assignment not found');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM volunteer_profiles WHERE id = v_volunteer_id AND user_id = v_caller_uid
  ) OR EXISTS (
    SELECT 1 FROM matches m JOIN ngo_profiles np ON m.ngo_id = np.id
    WHERE m.id = v_match_id AND np.user_id = v_caller_uid
  ) OR EXISTS (
    SELECT 1 FROM profiles WHERE id = v_caller_uid AND role = 'admin'
  ) INTO v_is_authorized;

  IF NOT v_is_authorized THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized to verify this delivery');
  END IF;

  v_code_hash := encode(digest(p_confirmation_code, 'sha256'), 'hex');

  SELECT confirmation_code_hash, verified_at
  INTO v_stored_hash, v_verified_at
  FROM delivery_confirmations
  WHERE assignment_id = p_assignment_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No confirmation record for this assignment');
  END IF;

  IF v_verified_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Delivery already confirmed');
  END IF;

  IF v_code_hash != v_stored_hash THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid confirmation code');
  END IF;

  UPDATE delivery_confirmations
  SET verified_at        = NOW(),
      verified_by        = v_caller_uid,
      delivered_quantity = p_delivered_qty,
      notes              = p_notes
  WHERE assignment_id = p_assignment_id;

  UPDATE assignments
  SET delivery_status = 'delivered',
      delivered_at    = NOW()
  WHERE id = p_assignment_id;

  UPDATE matches SET status = 'delivered'
  WHERE id = v_match_id;

  SELECT COUNT(*) INTO v_pending_count
  FROM matches
  WHERE donation_id = v_donation_id
    AND status IN ('accepted', 'collected');

  IF v_pending_count = 0 THEN
    UPDATE donations SET status = 'completed'
    WHERE id = v_donation_id;
  END IF;

  INSERT INTO rescue_events(donation_id, match_id, assignment_id, actor_id, event_type, description, metadata)
  VALUES(
    v_donation_id, v_match_id, p_assignment_id, v_caller_uid,
    'delivery_verified', 'Delivery verified and confirmed',
    jsonb_build_object('delivered_quantity', p_delivered_qty, 'notes', p_notes)
  );

  RETURN jsonb_build_object(
    'success',            true,
    'assignment_id',      p_assignment_id,
    'delivered_quantity', p_delivered_qty
  );

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- 9. Safe Public Impact Stats RPC for Landing Page (no PII leaked)
CREATE OR REPLACE FUNCTION get_public_impact_stats()
RETURNS JSONB AS $$
BEGIN
  RETURN jsonb_build_object(
    'meals_rescued', COALESCE((SELECT SUM(quantity) FROM donations WHERE status = 'completed'), 0),
    'active_donors', COALESCE((SELECT COUNT(*) FROM donor_profiles), 0),
    'verified_ngos', COALESCE((SELECT COUNT(*) FROM ngo_profiles WHERE verification_status = 'verified'), 0),
    'active_volunteers', COALESCE((SELECT COUNT(*) FROM volunteer_profiles), 0)
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

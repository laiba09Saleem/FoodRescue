-- ============================================================
-- FoodRescue MVP — Fix RLS Policies & Assignment Workflow
-- Migration 005
-- ============================================================

-- 1. Allow donors to insert matches (offers) for their own donations
CREATE POLICY "matches_insert_donor"
  ON matches FOR INSERT
  WITH CHECK (
    donation_id IN (
      SELECT d.id FROM donations d
      JOIN donor_profiles dp ON d.donor_id = dp.id
      WHERE dp.user_id = auth.uid()
    )
  );

-- 2. Allow unassigned pending assignments (volunteer_id NULL until claimed)
ALTER TABLE assignments ALTER COLUMN volunteer_id DROP NOT NULL;

-- 3. Allow volunteers to view unassigned/pending assignments
CREATE POLICY "assignments_read_pending_volunteer"
  ON assignments FOR SELECT
  USING (
    get_my_role() = 'volunteer'
    AND pickup_status = 'pending'
    AND volunteer_id IS NULL
  );

-- 4. Allow volunteers to claim unassigned pending assignments
CREATE POLICY "assignments_claim_volunteer"
  ON assignments FOR UPDATE
  USING (
    get_my_role() = 'volunteer'
    AND pickup_status = 'pending'
    AND volunteer_id IS NULL
  )
  WITH CHECK (
    volunteer_id IN (SELECT id FROM volunteer_profiles WHERE user_id = auth.uid())
  );

-- 5. Allow volunteers to read donations & matches for pending unassigned tasks
CREATE POLICY "donations_read_volunteer_pending"
  ON donations FOR SELECT
  USING (
    get_my_role() = 'volunteer'
    AND EXISTS (
      SELECT 1 FROM assignments a
      WHERE a.donation_id = donations.id
        AND a.pickup_status = 'pending'
        AND a.volunteer_id IS NULL
    )
  );

CREATE POLICY "matches_read_volunteer_pending"
  ON matches FOR SELECT
  USING (
    get_my_role() = 'volunteer'
    AND EXISTS (
      SELECT 1 FROM assignments a
      WHERE a.match_id = matches.id
        AND a.pickup_status = 'pending'
        AND a.volunteer_id IS NULL
    )
  );

-- 6. Allow NGOs to create an unassigned assignment when accepting a match
CREATE POLICY "assignments_insert_ngo"
  ON assignments FOR INSERT
  WITH CHECK (
    match_id IN (
      SELECT m.id FROM matches m
      WHERE m.ngo_id IN (
        SELECT id FROM ngo_profiles WHERE user_id = auth.uid()
      )
    )
  );

-- 7. Update accept_match to automatically create a pending assignment if none exists
CREATE OR REPLACE FUNCTION accept_match(
  p_match_id     UUID,
  p_ngo_user_id  UUID
)
RETURNS JSONB AS $$
DECLARE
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
  SELECT id INTO v_caller_ngo_id
  FROM ngo_profiles WHERE user_id = p_ngo_user_id;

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

  -- Create an unassigned pickup task if one doesn't exist yet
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
    v_donation_id, p_match_id, p_ngo_user_id,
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Transactional confirm_pickup RPC (updates assignment, match, and donation atomically)
CREATE OR REPLACE FUNCTION confirm_pickup(
  p_assignment_id     UUID,
  p_volunteer_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_volunteer_id  UUID;
  v_assign_vol_id UUID;
  v_match_id      UUID;
  v_donation_id   UUID;
  v_pickup_status TEXT;
BEGIN
  SELECT id INTO v_volunteer_id
  FROM volunteer_profiles WHERE user_id = p_volunteer_user_id;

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
    v_donation_id, v_match_id, p_assignment_id, p_volunteer_user_id,
    'pickup_confirmed', 'Volunteer confirmed pickup from donor'
  );

  RETURN jsonb_build_object('success', true, 'assignment_id', p_assignment_id);

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


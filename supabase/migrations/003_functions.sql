-- ============================================================
-- FoodRescue MVP — Database Functions
-- Migration 003: Transactional functions
-- NOTE: Run each function separately in Supabase SQL Editor
-- All 4 confirmed working as of project setup
-- ============================================================

-- ============================================================
-- Function 1: get_donation_allocation
-- ============================================================
CREATE OR REPLACE FUNCTION get_donation_allocation(p_donation_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_total      INTEGER := 0;
  v_allocated  INTEGER := 0;
  v_remaining  INTEGER := 0;
  v_result     JSONB;
BEGIN
  SELECT quantity INTO v_total
  FROM donations WHERE id = p_donation_id;

  IF v_total IS NULL THEN
    RETURN jsonb_build_object(
      'total_quantity', 0,
      'allocated_quantity', 0,
      'remaining_quantity', 0,
      'accepted_matches', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(SUM(allocated_quantity), 0)
  INTO v_allocated
  FROM matches
  WHERE donation_id = p_donation_id
    AND status IN ('accepted', 'collected', 'delivered');

  v_remaining := v_total - v_allocated;

  SELECT jsonb_build_object(
    'total_quantity',     v_total,
    'allocated_quantity', v_allocated,
    'remaining_quantity', v_remaining,
    'accepted_matches',   COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'match_id',           m.id,
            'ngo_name',           np.organization_name,
            'allocated_quantity', m.allocated_quantity,
            'status',             m.status,
            'accepted_at',        m.accepted_at
          )
        )
        FROM matches m
        JOIN ngo_profiles np ON m.ngo_id = np.id
        WHERE m.donation_id = p_donation_id
          AND m.status IN ('accepted', 'collected', 'delivered')
      ),
      '[]'::jsonb
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- Function 2: accept_match
-- ============================================================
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

-- ============================================================
-- Function 3: cancel_match
-- ============================================================
CREATE OR REPLACE FUNCTION cancel_match(
  p_match_id UUID,
  p_user_id  UUID,
  p_reason   TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_donation_id    UUID;
  v_allocated_qty  INTEGER;
  v_donation_qty   INTEGER;
  v_total_accepted INTEGER := 0;
  v_match_status   TEXT;
  v_result         JSONB;
BEGIN
  SELECT donation_id, allocated_quantity, status
  INTO v_donation_id, v_allocated_qty, v_match_status
  FROM matches WHERE id = p_match_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Match not found');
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
    v_donation_id, p_match_id, p_user_id,
    'match_cancelled', 'Match allocation cancelled',
    jsonb_build_object('released_quantity', v_allocated_qty, 'reason', p_reason)
  );

  SELECT jsonb_build_object('success', true, 'released_quantity', v_allocated_qty)
  INTO v_result;

  RETURN v_result;

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- Function 4: verify_delivery
-- ============================================================
CREATE OR REPLACE FUNCTION verify_delivery(
  p_assignment_id     UUID,
  p_confirmation_code TEXT,
  p_verified_by       UUID,
  p_delivered_qty     INTEGER,
  p_notes             TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_code_hash     TEXT;
  v_stored_hash   TEXT;
  v_verified_at   TIMESTAMPTZ;
  v_match_id      UUID;
  v_donation_id   UUID;
  v_pending_count INTEGER := 0;
  v_result        JSONB;
BEGIN
  v_code_hash := encode(digest(p_confirmation_code, 'sha256'), 'hex');

  SELECT confirmation_code_hash, verified_at
  INTO v_stored_hash, v_verified_at
  FROM delivery_confirmations
  WHERE assignment_id = p_assignment_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No confirmation record for this assignment');
  END IF;

  IF v_verified_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Delivery already confirmed');
  END IF;

  IF v_code_hash != v_stored_hash THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid confirmation code');
  END IF;

  SELECT match_id, donation_id
  INTO v_match_id, v_donation_id
  FROM assignments WHERE id = p_assignment_id;

  UPDATE delivery_confirmations
  SET verified_at        = NOW(),
      verified_by        = p_verified_by,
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
    v_donation_id, v_match_id, p_assignment_id, p_verified_by,
    'delivery_verified', 'Delivery verified and confirmed',
    jsonb_build_object('delivered_quantity', p_delivered_qty, 'notes', p_notes)
  );

  SELECT jsonb_build_object(
    'success',            true,
    'assignment_id',      p_assignment_id,
    'delivered_quantity', p_delivered_qty
  ) INTO v_result;

  RETURN v_result;

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

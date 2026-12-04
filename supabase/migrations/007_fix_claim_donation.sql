-- ============================================================
-- FoodRescue MVP — Fix NGO Direct Claim RLS & Atomic RPC
-- Migration 007
-- ============================================================

-- Ensure NGO can also insert/manage its own matches if needed
DROP POLICY IF EXISTS "matches_own_ngo" ON matches;
CREATE POLICY "matches_own_ngo"
  ON matches FOR ALL
  USING (
    ngo_id IN (SELECT id FROM public.ngo_profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    ngo_id IN (SELECT id FROM public.ngo_profiles WHERE user_id = auth.uid())
  );

-- Atomic SECURITY DEFINER RPC for NGO claiming an available donation directly
CREATE OR REPLACE FUNCTION claim_donation(
  p_donation_id UUID,
  p_quantity    INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid     UUID := auth.uid();
  v_ngo_id         UUID;
  v_donation_qty   INTEGER;
  v_donation_status TEXT;
  v_deadline       TIMESTAMPTZ;
  v_already_taken  INTEGER := 0;
  v_remaining      INTEGER;
  v_match_id       UUID;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Quantity must be greater than zero');
  END IF;

  SELECT id INTO v_ngo_id
  FROM public.ngo_profiles
  WHERE user_id = v_caller_uid;

  IF v_ngo_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'NGO profile not found');
  END IF;

  SELECT quantity, status, pickup_deadline
  INTO v_donation_qty, v_donation_status, v_deadline
  FROM public.donations
  WHERE id = p_donation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Donation not found');
  END IF;

  IF v_donation_status NOT IN ('available', 'partially_allocated') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Donation is no longer available');
  END IF;

  IF v_deadline <= NOW() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Pickup deadline has passed');
  END IF;

  SELECT COALESCE(SUM(allocated_quantity), 0)
  INTO v_already_taken
  FROM public.matches
  WHERE donation_id = p_donation_id
    AND status IN ('accepted', 'collected', 'delivered');

  v_remaining := v_donation_qty - v_already_taken;

  IF p_quantity > v_remaining THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Requested quantity exceeds available (' || v_remaining || ' left)'
    );
  END IF;

  INSERT INTO public.matches(
    donation_id, ngo_id, allocated_quantity, status, accepted_at, match_reason
  )
  VALUES(
    p_donation_id, v_ngo_id, p_quantity, 'accepted', NOW(),
    jsonb_build_object('source', 'ngo_direct_claim')
  )
  RETURNING id INTO v_match_id;

  v_already_taken := v_already_taken + p_quantity;

  IF v_already_taken >= v_donation_qty THEN
    UPDATE public.donations SET status = 'fully_allocated' WHERE id = p_donation_id;
  ELSE
    UPDATE public.donations SET status = 'partially_allocated' WHERE id = p_donation_id;
  END IF;

  INSERT INTO public.assignments(match_id, donation_id, volunteer_id, pickup_status, delivery_status)
  VALUES(v_match_id, p_donation_id, NULL, 'pending', 'pending');

  INSERT INTO public.rescue_events(donation_id, match_id, actor_id, event_type, description, metadata)
  VALUES(
    p_donation_id, v_match_id, v_caller_uid,
    'match_accepted', 'NGO claimed available donation',
    jsonb_build_object(
      'allocated_quantity', p_quantity,
      'remaining_quantity', v_remaining - p_quantity
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'match_id', v_match_id,
    'allocated_quantity', p_quantity,
    'remaining_quantity', v_remaining - p_quantity
  );

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

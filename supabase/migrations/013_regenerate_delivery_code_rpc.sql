-- ============================================================
-- FoodRescue MVP — Regenerate Delivery Handover Code RPC
-- Migration 013
-- ============================================================

CREATE OR REPLACE FUNCTION regenerate_delivery_code(
  p_assignment_id UUID,
  p_code_hash     TEXT,
  p_plain_code    TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid   UUID := auth.uid();
  v_volunteer_id UUID;
  v_assign_vol   UUID;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT id INTO v_volunteer_id
  FROM public.volunteer_profiles
  WHERE user_id = v_caller_uid;

  SELECT volunteer_id INTO v_assign_vol
  FROM public.assignments
  WHERE id = p_assignment_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Assignment not found');
  END IF;

  IF v_assign_vol != v_volunteer_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  INSERT INTO public.delivery_confirmations(assignment_id, confirmation_code_hash, handover_code)
  VALUES(p_assignment_id, p_code_hash, p_plain_code)
  ON CONFLICT (assignment_id) DO UPDATE
    SET confirmation_code_hash = EXCLUDED.confirmation_code_hash,
        handover_code = EXCLUDED.handover_code;

  RETURN jsonb_build_object('success', true, 'code', p_plain_code);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

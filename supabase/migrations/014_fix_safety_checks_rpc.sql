-- ============================================================
-- FoodRescue MVP — Fix safety_checks RLS via Atomic RPC
-- Migration 014
-- ============================================================

DROP POLICY IF EXISTS "safety_checks_insert_volunteer" ON safety_checks;
CREATE POLICY "safety_checks_insert_volunteer"
  ON safety_checks FOR INSERT
  WITH CHECK (checked_by = auth.uid());

CREATE OR REPLACE FUNCTION submit_safety_check(
  p_donation_id                UUID,
  p_preparation_time_confirmed BOOLEAN,
  p_storage_confirmed          BOOLEAN,
  p_packaging_confirmed        BOOLEAN,
  p_contamination_check_passed BOOLEAN,
  p_notes                      TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_check_id   UUID;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  INSERT INTO public.safety_checks(
    donation_id,
    checked_by,
    preparation_time_confirmed,
    storage_confirmed,
    packaging_confirmed,
    contamination_check_passed,
    notes,
    review_status
  )
  VALUES(
    p_donation_id,
    v_caller_uid,
    COALESCE(p_preparation_time_confirmed, FALSE),
    COALESCE(p_storage_confirmed, FALSE),
    COALESCE(p_packaging_confirmed, FALSE),
    COALESCE(p_contamination_check_passed, FALSE),
    p_notes,
    'pending'
  )
  RETURNING id INTO v_check_id;

  RETURN jsonb_build_object('success', true, 'safety_check_id', v_check_id);

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

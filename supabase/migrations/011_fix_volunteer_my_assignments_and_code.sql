-- ============================================================
-- FoodRescue MVP — Fix Volunteer My Assignments & Persistent Handover Code
-- Migration 011
-- ============================================================

-- 1. Add handover_code column to delivery_confirmations so active codes never get lost across refreshes/multiple meals
ALTER TABLE public.delivery_confirmations
  ADD COLUMN IF NOT EXISTS handover_code TEXT;

-- 2. Update accept_assignment to also store handover_code
CREATE OR REPLACE FUNCTION accept_assignment(
  p_assignment_id UUID,
  p_code_hash     TEXT,
  p_plain_code    TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid    UUID := auth.uid();
  v_volunteer_id  UUID;
  v_donation_id   UUID;
  v_match_id      UUID;
  v_current_vol   UUID;
  v_pickup_status TEXT;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT id INTO v_volunteer_id
  FROM public.volunteer_profiles
  WHERE user_id = v_caller_uid;

  IF v_volunteer_id IS NULL THEN
    INSERT INTO public.volunteer_profiles(user_id, city, availability_status)
    VALUES(v_caller_uid, 'Lahore', 'available')
    RETURNING id INTO v_volunteer_id;
  END IF;

  SELECT donation_id, match_id, volunteer_id, pickup_status
  INTO v_donation_id, v_match_id, v_current_vol, v_pickup_status
  FROM public.assignments
  WHERE id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Assignment not found');
  END IF;

  IF v_pickup_status != 'pending' OR (v_current_vol IS NOT NULL AND v_current_vol != v_volunteer_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Task is no longer available');
  END IF;

  UPDATE public.assignments
  SET volunteer_id  = v_volunteer_id,
      pickup_status = 'accepted',
      accepted_at   = NOW()
  WHERE id = p_assignment_id;

  UPDATE public.volunteer_profiles
  SET availability_status = 'assigned'
  WHERE id = v_volunteer_id;

  INSERT INTO public.delivery_confirmations(assignment_id, confirmation_code_hash, handover_code)
  VALUES(p_assignment_id, p_code_hash, p_plain_code)
  ON CONFLICT (assignment_id) DO UPDATE
    SET confirmation_code_hash = EXCLUDED.confirmation_code_hash,
        handover_code = COALESCE(EXCLUDED.handover_code, public.delivery_confirmations.handover_code);

  INSERT INTO public.rescue_events(donation_id, match_id, assignment_id, actor_id, event_type, description)
  VALUES(
    v_donation_id, v_match_id, p_assignment_id, v_caller_uid,
    'assignment_accepted', 'Volunteer accepted pickup assignment'
  );

  RETURN jsonb_build_object('success', true, 'assignment_id', p_assignment_id);

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- 3. RPC: Get all assignments for the logged-in volunteer (bypasses nested RLS issues)
CREATE OR REPLACE FUNCTION get_my_assignments()
RETURNS JSONB AS $$
DECLARE
  v_caller_uid   UUID := auth.uid();
  v_volunteer_id UUID;
  v_rows         JSONB;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT id INTO v_volunteer_id
  FROM public.volunteer_profiles
  WHERE user_id = v_caller_uid;

  IF v_volunteer_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(r ORDER BY r.assigned_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      a.*,
      dc.handover_code,
      jsonb_build_object(
        'food_name', d.food_name,
        'quantity', d.quantity,
        'unit', d.unit,
        'pickup_address', d.pickup_address,
        'pickup_deadline', d.pickup_deadline,
        'status', d.status
      ) AS donations,
      jsonb_build_object(
        'allocated_quantity', m.allocated_quantity,
        'ngo_id', m.ngo_id,
        'ngo_profiles', jsonb_build_object(
          'organization_name', np.organization_name,
          'address', np.address
        )
      ) AS matches
    FROM public.assignments a
    JOIN public.donations d ON a.donation_id = d.id
    JOIN public.matches m ON a.match_id = m.id
    JOIN public.ngo_profiles np ON m.ngo_id = np.id
    LEFT JOIN public.delivery_confirmations dc ON dc.assignment_id = a.id
    WHERE a.volunteer_id = v_volunteer_id
  ) r;

  RETURN v_rows;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

-- ============================================================
-- FoodRescue MVP — Fix Volunteer Available Tasks & Accept RPC
-- Migration 009
-- ============================================================

-- Ensure volunteer_id is nullable for open tasks
ALTER TABLE public.assignments ALTER COLUMN volunteer_id DROP NOT NULL;

-- Ensure pending task RLS policies exist
DROP POLICY IF EXISTS "assignments_read_pending_volunteer" ON assignments;
CREATE POLICY "assignments_read_pending_volunteer"
  ON assignments FOR SELECT
  USING (
    get_my_role() = 'volunteer'
    AND pickup_status = 'pending'
    AND volunteer_id IS NULL
  );

DROP POLICY IF EXISTS "assignments_claim_volunteer" ON assignments;
CREATE POLICY "assignments_claim_volunteer"
  ON assignments FOR UPDATE
  USING (
    get_my_role() = 'volunteer'
    AND pickup_status = 'pending'
    AND volunteer_id IS NULL
  )
  WITH CHECK (
    volunteer_id IN (SELECT id FROM public.volunteer_profiles WHERE user_id = auth.uid())
  );

-- RPC: Get all available unassigned pickup tasks for volunteers
CREATE OR REPLACE FUNCTION get_available_tasks(p_city TEXT DEFAULT NULL)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_role       TEXT;
  v_tasks      JSONB;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_caller_uid;
  IF v_role NOT IN ('volunteer', 'admin') THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(t ORDER BY t.assigned_at ASC), '[]'::jsonb)
  INTO v_tasks
  FROM (
    SELECT
      a.id,
      a.match_id,
      a.donation_id,
      a.volunteer_id,
      a.pickup_status,
      a.delivery_status,
      a.assigned_at,
      jsonb_build_object(
        'food_name', d.food_name,
        'quantity', d.quantity,
        'unit', d.unit,
        'pickup_address', d.pickup_address,
        'pickup_deadline', d.pickup_deadline,
        'city', d.city,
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
    WHERE a.pickup_status = 'pending'
      AND a.volunteer_id IS NULL
      AND (p_city IS NULL OR d.city = p_city)
  ) t;

  RETURN v_tasks;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions;

-- RPC: Atomically claim and accept an available pickup task
CREATE OR REPLACE FUNCTION accept_assignment(
  p_assignment_id UUID,
  p_code_hash     TEXT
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
    RETURN jsonb_build_object('success', false, 'error', 'Volunteer profile not found');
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

  INSERT INTO public.delivery_confirmations(assignment_id, confirmation_code_hash)
  VALUES(p_assignment_id, p_code_hash)
  ON CONFLICT (assignment_id) DO UPDATE
    SET confirmation_code_hash = EXCLUDED.confirmation_code_hash;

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

-- ============================================================
-- FoodRescue MVP — Fix NGO Demand Creation RLS via Atomic RPC
-- Migration 008
-- ============================================================

-- Ensure ngo_demands policy is clean
DROP POLICY IF EXISTS "ngo_demands_own_ngo" ON ngo_demands;
CREATE POLICY "ngo_demands_own_ngo"
  ON ngo_demands FOR ALL
  USING (
    ngo_id IN (SELECT id FROM public.ngo_profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    ngo_id IN (SELECT id FROM public.ngo_profiles WHERE user_id = auth.uid())
  );

-- Atomic SECURITY DEFINER RPC for NGO publishing food demand
CREATE OR REPLACE FUNCTION create_ngo_demand(
  p_food_category      TEXT,
  p_requested_quantity INTEGER,
  p_required_by        TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_ngo_id     UUID;
  v_demand     public.ngo_demands;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  IF p_requested_quantity IS NULL OR p_requested_quantity <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Requested quantity must be greater than zero');
  END IF;

  SELECT id INTO v_ngo_id
  FROM public.ngo_profiles
  WHERE user_id = v_caller_uid;

  IF v_ngo_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'NGO profile not found');
  END IF;

  INSERT INTO public.ngo_demands(
    ngo_id, food_category, requested_quantity, remaining_quantity, required_by, demand_status
  )
  VALUES(
    v_ngo_id, p_food_category, p_requested_quantity, p_requested_quantity, p_required_by, 'active'
  )
  RETURNING * INTO v_demand;

  RETURN jsonb_build_object('success', true, 'demand', to_jsonb(v_demand));

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

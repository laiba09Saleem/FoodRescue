-- ============================================================
-- FoodRescue MVP — Sync NGO Accepted Matches with Volunteer Assignments
-- Migration 012
-- ============================================================

CREATE OR REPLACE FUNCTION get_ngo_accepted_matches()
RETURNS JSONB AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_ngo_id     UUID;
  v_rows       JSONB;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT id INTO v_ngo_id
  FROM public.ngo_profiles
  WHERE user_id = v_caller_uid;

  IF v_ngo_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(m_row ORDER BY m_row.accepted_at DESC NULLS LAST, m_row.created_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      m.*,
      jsonb_build_object(
        'food_name', d.food_name,
        'food_category', d.food_category,
        'quantity', d.quantity,
        'unit', d.unit,
        'pickup_deadline', d.pickup_deadline,
        'pickup_address', d.pickup_address,
        'status', d.status
      ) AS donations,
      CASE WHEN nd.id IS NOT NULL THEN
        jsonb_build_object('food_category', nd.food_category, 'requested_quantity', nd.requested_quantity)
      ELSE NULL END AS ngo_demands,
      COALESCE(
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', a.id,
              'volunteer_id', a.volunteer_id,
              'volunteer_name', vp_prof.full_name,
              'pickup_status', a.pickup_status,
              'delivery_status', a.delivery_status,
              'pickup_at', a.pickup_at,
              'delivered_at', a.delivered_at,
              'handover_code', dc.handover_code
            )
            ORDER BY a.created_at DESC
          )
          FROM public.assignments a
          LEFT JOIN public.volunteer_profiles vp ON a.volunteer_id = vp.id
          LEFT JOIN public.profiles vp_prof ON vp.user_id = vp_prof.id
          LEFT JOIN public.delivery_confirmations dc ON dc.assignment_id = a.id
          WHERE a.match_id = m.id
        ),
        '[]'::jsonb
      ) AS assignments
    FROM public.matches m
    JOIN public.donations d ON m.donation_id = d.id
    LEFT JOIN public.ngo_demands nd ON m.demand_id = nd.id
    WHERE m.ngo_id = v_ngo_id
      AND m.status IN ('accepted', 'collected', 'delivered')
  ) m_row;

  RETURN v_rows;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

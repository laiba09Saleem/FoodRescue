-- ============================================================
-- FoodRescue MVP — Fix Donor DonationDetail Bundle RPC
-- Migration 010
-- ============================================================

CREATE OR REPLACE FUNCTION get_donation_detail_bundle(p_donation_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_is_allowed BOOLEAN := FALSE;
  v_donation   JSONB;
  v_matches    JSONB;
  v_events     JSONB;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.donations d
    JOIN public.donor_profiles dp ON d.donor_id = dp.id
    WHERE d.id = p_donation_id AND dp.user_id = v_caller_uid
  ) OR EXISTS (
    SELECT 1 FROM public.profiles WHERE id = v_caller_uid AND role = 'admin'
  ) INTO v_is_allowed;

  IF NOT v_is_allowed THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  SELECT to_jsonb(d.*) INTO v_donation
  FROM public.donations d WHERE d.id = p_donation_id;

  SELECT COALESCE(jsonb_agg(m_row ORDER BY m_row.matching_score DESC NULLS LAST, m_row.created_at DESC), '[]'::jsonb)
  INTO v_matches
  FROM (
    SELECT
      m.*,
      jsonb_build_object(
        'organization_name', np.organization_name,
        'city', np.city,
        'is_demo', np.is_demo
      ) AS ngo_profiles,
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
              'delivered_at', a.delivered_at
            )
            ORDER BY a.created_at DESC
          )
          FROM public.assignments a
          LEFT JOIN public.volunteer_profiles vp ON a.volunteer_id = vp.id
          LEFT JOIN public.profiles vp_prof ON vp.user_id = vp_prof.id
          WHERE a.match_id = m.id
        ),
        '[]'::jsonb
      ) AS assignments
    FROM public.matches m
    JOIN public.ngo_profiles np ON m.ngo_id = np.id
    WHERE m.donation_id = p_donation_id
  ) m_row;

  SELECT COALESCE(jsonb_agg(e_row ORDER BY e_row.created_at DESC), '[]'::jsonb)
  INTO v_events
  FROM (
    SELECT
      e.*,
      CASE WHEN p.id IS NOT NULL THEN jsonb_build_object('full_name', p.full_name, 'role', p.role) ELSE NULL END AS profiles
    FROM public.rescue_events e
    LEFT JOIN public.profiles p ON e.actor_id = p.id
    WHERE e.donation_id = p_donation_id
  ) e_row;

  RETURN jsonb_build_object(
    'success', true,
    'donation', v_donation,
    'matches', v_matches,
    'events', v_events
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

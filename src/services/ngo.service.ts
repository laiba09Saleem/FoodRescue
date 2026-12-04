import { supabase } from '@/lib/supabase'
import { NgoProfile, NgoDemand } from '@/types/database.types'

export async function getNgoProfile(userId: string): Promise<NgoProfile | null> {
  const { data, error } = await supabase
    .from('ngo_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function createNgoDemand(
  _ngoId: string,
  input: {
    food_category: string
    requested_quantity: number
    required_by?: string
  }
): Promise<NgoDemand> {
  const { data, error } = await supabase.rpc('create_ngo_demand', {
    p_food_category: input.food_category,
    p_requested_quantity: input.requested_quantity,
    p_required_by: input.required_by ? new Date(input.required_by).toISOString() : null,
  })

  if (error) throw error
  if (!data?.success) {
    throw new Error(data?.error || 'Failed to create demand')
  }
  return data.demand as NgoDemand
}

export async function getNgoDemands(ngoId: string): Promise<NgoDemand[]> {
  const { data, error } = await supabase
    .from('ngo_demands')
    .select('*')
    .eq('ngo_id', ngoId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function acceptMatch(matchId: string, userId: string) {
  const { data, error } = await supabase.rpc('accept_match', {
    p_match_id: matchId,
    p_ngo_user_id: userId,
  })
  if (error) throw error
  return data
}

export async function rejectMatch(matchId: string, reason: string, userId: string) {
  const { error: matchError } = await supabase
    .from('matches')
    .update({ status: 'rejected', rejection_reason: reason })
    .eq('id', matchId)

  if (matchError) throw matchError

  const { data: match } = await supabase
    .from('matches')
    .select('donation_id')
    .eq('id', matchId)
    .single()

  if (match) {
    await supabase.from('rescue_events').insert({
      donation_id: match.donation_id,
      match_id: matchId,
      actor_id: userId,
      event_type: 'match_rejected',
      description: `NGO rejected match: ${reason}`,
      metadata: { reason },
    })
  }
}

export async function getNgoAcceptedMatches(_ngoId: string) {
  const { data, error } = await supabase.rpc('get_ngo_accepted_matches')
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function getNgoOfferedMatches(ngoId: string) {
  const { data, error } = await supabase
    .from('matches')
    .select(`
      *,
      donations(food_name, food_category, quantity, unit, pickup_deadline, pickup_address, status, storage_conditions)
    `)
    .eq('ngo_id', ngoId)
    .in('status', ['offered', 'suggested'])
    .order('created_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function getNgoMatchHistory(ngoId: string) {
  const { data, error } = await supabase
    .from('matches')
    .select(`
      *,
      donations(food_name, food_category, quantity, unit, pickup_deadline, pickup_address, status)
    `)
    .eq('ngo_id', ngoId)
    .in('status', ['delivered', 'rejected', 'cancelled'])
    .order('created_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function closeNgoDemand(demandId: string) {
  const { error } = await supabase
    .from('ngo_demands')
    .update({ demand_status: 'cancelled' })
    .eq('id', demandId)

  if (error) throw error
}

export async function claimDonation(
  donationId: string,
  _ngoId: string,
  quantity: number,
  _userId: string
) {
  const { data, error } = await supabase.rpc('claim_donation', {
    p_donation_id: donationId,
    p_quantity: quantity,
  })

  if (error) throw error
  if (!data?.success) {
    throw new Error(data?.error || 'Failed to claim donation')
  }

  return data
}

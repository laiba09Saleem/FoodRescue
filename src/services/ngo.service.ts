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
  ngoId: string,
  input: {
    food_category: string
    requested_quantity: number
    required_by?: string
  }
): Promise<NgoDemand> {
  const { data, error } = await supabase
    .from('ngo_demands')
    .insert({
      ngo_id: ngoId,
      food_category: input.food_category,
      requested_quantity: input.requested_quantity,
      remaining_quantity: input.requested_quantity,
      required_by: input.required_by ? new Date(input.required_by).toISOString() : null,
      demand_status: 'active',
    })
    .select()
    .single()

  if (error) throw error
  return data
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

export async function getNgoAcceptedMatches(ngoId: string) {
  const { data, error } = await supabase
    .from('matches')
    .select(`
      *,
      donations(food_name, food_category, quantity, unit, pickup_deadline, pickup_address, status),
      ngo_demands(food_category, requested_quantity),
      assignments(id, volunteer_id, pickup_status, delivery_status, pickup_at, delivered_at)
    `)
    .eq('ngo_id', ngoId)
    .in('status', ['accepted', 'collected', 'delivered'])
    .order('accepted_at', { ascending: false })

  if (error) throw error
  return data || []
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
  ngoId: string,
  quantity: number,
  userId: string
) {
  const { data: match, error: insertError } = await supabase
    .from('matches')
    .insert({
      donation_id: donationId,
      ngo_id: ngoId,
      allocated_quantity: quantity,
      status: 'offered',
      match_reason: { source: 'ngo_direct_claim' },
    })
    .select()
    .single()

  if (insertError) throw insertError

  const result = await acceptMatch(match.id, userId)
  if (!result?.success) {
    // Clean up offered match if accept_match failed (e.g. quantity exceeded)
    await supabase.from('matches').delete().eq('id', match.id)
    throw new Error(result?.error || 'Failed to claim donation')
  }

  return result
}

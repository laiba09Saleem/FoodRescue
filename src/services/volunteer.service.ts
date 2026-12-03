import { supabase } from '@/lib/supabase'
import { VolunteerProfile, Assignment } from '@/types/database.types'
import { hashCode } from '@/lib/utils'

export async function getVolunteerProfile(userId: string): Promise<VolunteerProfile | null> {
  const { data, error } = await supabase
    .from('volunteer_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function getAvailableAssignments(city?: string) {
  let query = supabase
    .from('assignments')
    .select(`
      *,
      donations(food_name, quantity, unit, pickup_address, pickup_deadline, city),
      matches(allocated_quantity, ngo_id, ngo_profiles(organization_name, address))
    `)
    .eq('pickup_status', 'pending')
    .is('volunteer_id', null)

  if (city) {
    query = query.eq('donations.city', city)
  }

  const { data, error } = await query.order('assigned_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function getVolunteerAssignments(volunteerId: string): Promise<Assignment[]> {
  const { data, error } = await supabase
    .from('assignments')
    .select(`
      *,
      donations(food_name, quantity, unit, pickup_address, pickup_deadline, donor_id, donor_profiles(organization_name)),
      matches(allocated_quantity, ngo_id, ngo_profiles(organization_name, address))
    `)
    .eq('volunteer_id', volunteerId)
    .order('assigned_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function acceptAssignment(assignmentId: string, userId: string) {
  const { data: volunteer, error: volError } = await supabase
    .from('volunteer_profiles')
    .select('id')
    .eq('user_id', userId)
    .single()

  if (volError || !volunteer) throw new Error('Volunteer profile not found')

  const { error } = await supabase
    .from('assignments')
    .update({
      volunteer_id: volunteer.id,
      pickup_status: 'accepted',
      accepted_at: new Date().toISOString(),
    })
    .eq('id', assignmentId)

  if (error) throw error

  const { data: assignment } = await supabase
    .from('assignments')
    .select('donation_id, match_id')
    .eq('id', assignmentId)
    .single()

  if (assignment) {
    await supabase.from('rescue_events').insert({
      donation_id: assignment.donation_id,
      match_id: assignment.match_id,
      assignment_id: assignmentId,
      actor_id: userId,
      event_type: 'assignment_accepted',
      description: 'Volunteer accepted pickup assignment',
    })
  }

  // Update volunteer availability
  await supabase
    .from('volunteer_profiles')
    .update({ availability_status: 'assigned' })
    .eq('id', volunteer.id)

  // Generate confirmation code
  const code = Math.random().toString(36).substring(2, 8).toUpperCase()
  const codeHash = await hashCode(code)

  await supabase.from('delivery_confirmations').upsert({
    assignment_id: assignmentId,
    confirmation_code_hash: codeHash,
  }, { onConflict: 'assignment_id' })

  return { code }
}

export async function updateVolunteerAvailability(
  volunteerId: string,
  status: 'available' | 'unavailable'
) {
  const { error } = await supabase
    .from('volunteer_profiles')
    .update({ availability_status: status })
    .eq('id', volunteerId)

  if (error) throw error
}

export async function submitSafetyCheck(
  donationId: string,
  userId: string,
  checks: {
    preparation_time_confirmed: boolean
    storage_confirmed: boolean
    packaging_confirmed: boolean
    contamination_check_passed: boolean
    notes?: string
  }
) {
  const { error } = await supabase.from('safety_checks').insert({
    donation_id: donationId,
    checked_by: userId,
    ...checks,
    review_status: 'pending',
  })

  if (error) throw error
}

export async function rejectAssignment(assignmentId: string, reason: string, userId: string) {
  const { error } = await supabase
    .from('assignments')
    .update({
      pickup_status: 'rejected',
      cancellation_reason: reason,
    })
    .eq('id', assignmentId)

  if (error) throw error

  const { data: assignment } = await supabase
    .from('assignments')
    .select('donation_id, match_id')
    .eq('id', assignmentId)
    .single()

  if (assignment) {
    await supabase.from('rescue_events').insert({
      donation_id: assignment.donation_id,
      match_id: assignment.match_id,
      assignment_id: assignmentId,
      actor_id: userId,
      event_type: 'assignment_rejected',
      description: `Volunteer rejected assignment: ${reason}`,
      metadata: { reason },
    })
  }
}

export async function cancelAssignment(assignmentId: string, reason: string, userId: string) {
  const { error } = await supabase
    .from('assignments')
    .update({
      pickup_status: 'cancelled',
      cancellation_reason: reason,
    })
    .eq('id', assignmentId)

  if (error) throw error

  const { data: assignment } = await supabase
    .from('assignments')
    .select('donation_id, match_id, volunteer_id')
    .eq('id', assignmentId)
    .single()

  if (assignment) {
    await supabase.from('rescue_events').insert({
      donation_id: assignment.donation_id,
      match_id: assignment.match_id,
      assignment_id: assignmentId,
      actor_id: userId,
      event_type: 'assignment_cancelled',
      description: `Volunteer cancelled assignment: ${reason}`,
      metadata: { reason },
    })

    // Update volunteer availability
    await supabase
      .from('volunteer_profiles')
      .update({ availability_status: 'available' })
      .eq('id', assignment.volunteer_id)
  }
}

export async function confirmPickup(assignmentId: string, userId: string) {
  const { error } = await supabase
    .from('assignments')
    .update({
      pickup_status: 'picked_up',
      pickup_at: new Date().toISOString(),
      delivery_status: 'delivery_in_progress',
    })
    .eq('id', assignmentId)

  if (error) throw error

  const { data: assignment } = await supabase
    .from('assignments')
    .select('donation_id, match_id')
    .eq('id', assignmentId)
    .single()

  if (assignment) {
    await supabase.from('rescue_events').insert({
      donation_id: assignment.donation_id,
      match_id: assignment.match_id,
      assignment_id: assignmentId,
      actor_id: userId,
      event_type: 'pickup_confirmed',
      description: 'Volunteer confirmed pickup from donor',
    })

    // Update match status
    await supabase
      .from('matches')
      .update({ status: 'collected' })
      .eq('id', assignment.match_id)
  }
}

export async function verifyDelivery(
  assignmentId: string,
  confirmationCode: string,
  deliveredQuantity: number,
  userId: string
) {
  const { data, error } = await supabase.rpc('verify_delivery', {
    p_assignment_id: assignmentId,
    p_confirmation_code: confirmationCode,
    p_verified_by: userId,
    p_delivered_qty: deliveredQuantity,
  })

  if (error) throw error

  // Update volunteer availability
  const { data: assignment } = await supabase
    .from('assignments')
    .select('volunteer_id')
    .eq('id', assignmentId)
    .single()

  if (assignment) {
    await supabase
      .from('volunteer_profiles')
      .update({ availability_status: 'available' })
      .eq('id', assignment.volunteer_id)
  }

  return data
}

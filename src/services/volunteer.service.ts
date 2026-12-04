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
  const { data, error } = await supabase.rpc('get_available_tasks', {
    p_city: city || null,
  })
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function getVolunteerAssignments(_volunteerId: string): Promise<Assignment[]> {
  const { data, error } = await supabase.rpc('get_my_assignments')
  if (error) throw error
  return Array.isArray(data) ? (data as Assignment[]) : []
}

export async function acceptAssignment(assignmentId: string, _userId: string) {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase()
  const codeHash = await hashCode(code)

  const { data, error } = await supabase.rpc('accept_assignment', {
    p_assignment_id: assignmentId,
    p_code_hash: codeHash,
    p_plain_code: code,
  })

  if (error) throw error
  if (!data?.success) {
    throw new Error(data?.error || 'Failed to accept task')
  }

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
  _userId: string,
  checks: {
    preparation_time_confirmed: boolean
    storage_confirmed: boolean
    packaging_confirmed: boolean
    contamination_check_passed: boolean
    notes?: string
  }
) {
  const { data, error } = await supabase.rpc('submit_safety_check', {
    p_donation_id: donationId,
    p_preparation_time_confirmed: checks.preparation_time_confirmed,
    p_storage_confirmed: checks.storage_confirmed,
    p_packaging_confirmed: checks.packaging_confirmed,
    p_contamination_check_passed: checks.contamination_check_passed,
    p_notes: checks.notes || null,
  })

  if (error) throw error
  if (!data?.success) {
    throw new Error(data?.error || 'Failed to submit safety check')
  }
  return data
}

export async function regenerateDeliveryCode(assignmentId: string) {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase()
  const codeHash = await hashCode(code)

  const { data, error } = await supabase.rpc('regenerate_delivery_code', {
    p_assignment_id: assignmentId,
    p_code_hash: codeHash,
    p_plain_code: code,
  })

  if (error) throw error
  if (!data?.success) {
    throw new Error(data?.error || 'Failed to regenerate code')
  }
  return { code }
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
  const { data, error } = await supabase.rpc('confirm_pickup', {
    p_assignment_id: assignmentId,
    p_volunteer_user_id: userId,
  })

  if (error) throw error
  if (data && data.success === false) {
    throw new Error(data.error || 'Failed to confirm pickup')
  }
  return data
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

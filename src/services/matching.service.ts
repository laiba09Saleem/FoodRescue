import { supabase } from '@/lib/supabase'
import { Donation, NgoProfile, NgoDemand } from '@/types/database.types'
import { calculateDistance } from '@/lib/utils'

export interface MatchingCriteria {
  demandFitWeight: number // 35%
  capacityWeight: number // 25%
  pickupFeasibilityWeight: number // 20%
  categoryCompatibilityWeight: number // 10%
  proximityWeight: number // 10%
}

export const DEFAULT_WEIGHTS: MatchingCriteria = {
  demandFitWeight: 0.35,
  capacityWeight: 0.25,
  pickupFeasibilityWeight: 0.20,
  categoryCompatibilityWeight: 0.10,
  proximityWeight: 0.10,
}

export interface NgoRecommendation {
  ngo: NgoProfile
  score: number
  reasons: {
    demandFit?: string
    capacity?: string
    pickup?: string
    category?: string
    distance?: string
  }
  suggestedQuantity: number
  activeDemands: NgoDemand[]
}

export async function getVerifiedNgos(): Promise<NgoProfile[]> {
  const { data, error } = await supabase
    .from('ngo_profiles')
    .select('*')
    .eq('verification_status', 'verified')

  if (error) throw error
  return data || []
}

export async function getNgoDemands(ngoId: string): Promise<NgoDemand[]> {
  const { data, error } = await supabase
    .from('ngo_demands')
    .select('*')
    .eq('ngo_id', ngoId)
    .eq('demand_status', 'active')

  if (error) throw error
  return data || []
}

export async function getAllActiveDemands(): Promise<NgoDemand[]> {
  const { data, error } = await supabase
    .from('ngo_demands')
    .select('*')
    .eq('demand_status', 'active')
    .gt('remaining_quantity', 0)

  if (error) throw error
  return data || []
}

function calculateDemandFitScore(
  donation: Donation,
  ngo: NgoProfile,
  demands: NgoDemand[]
): { score: number; reason: string } {
  // Find matching demand
  const matchingDemand = demands.find(
    (d) => d.food_category === donation.food_category && d.remaining_quantity > 0
  )

  if (!matchingDemand) {
    return { score: 0, reason: 'No active demand for this food category' }
  }

  const demandRatio = Math.min(matchingDemand.remaining_quantity / donation.quantity, 1)
  const score = demandRatio * 100

  if (demandRatio >= 0.9) {
    return {
      score,
      reason: `High demand match — NGO needs ${matchingDemand.remaining_quantity} ${donation.unit}`,
    }
  } else if (demandRatio >= 0.5) {
    return {
      score,
      reason: `Good demand match — NGO needs ${matchingDemand.remaining_quantity} ${donation.unit}`,
    }
  } else {
    return {
      score,
      reason: `Partial demand match — NGO needs ${matchingDemand.remaining_quantity} ${donation.unit}`,
    }
  }
}

function calculateCapacityScore(
  donation: Donation,
  ngo: NgoProfile
): { score: number; reason: string } {
  if (!ngo.receiving_capacity) {
    return { score: 50, reason: 'Capacity not specified' }
  }

  const capacityRatio = Math.min(ngo.receiving_capacity / donation.quantity, 1)
  const score = capacityRatio * 100

  if (capacityRatio >= 1) {
    return { score, reason: `Sufficient capacity — can receive ${ngo.receiving_capacity} ${donation.unit}` }
  } else if (capacityRatio >= 0.5) {
    return { score, reason: `Adequate capacity — can receive ${ngo.receiving_capacity} ${donation.unit}` }
  } else {
    return {
      score,
      reason: `Limited capacity — can only receive ${ngo.receiving_capacity} ${donation.unit}`,
    }
  }
}

function calculatePickupFeasibilityScore(
  donation: Donation
): { score: number; reason: string } {
  const now = new Date()
  const deadline = new Date(donation.pickup_deadline)
  const hoursUntilDeadline = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60)

  if (hoursUntilDeadline < 0) {
    return { score: 0, reason: 'Deadline has passed' }
  } else if (hoursUntilDeadline < 2) {
    return { score: 60, reason: 'Very tight deadline — less than 2 hours' }
  } else if (hoursUntilDeadline < 6) {
    return { score: 80, reason: `Feasible — ${hoursUntilDeadline.toFixed(0)} hours until deadline` }
  } else {
    return { score: 100, reason: `Good time window — ${hoursUntilDeadline.toFixed(0)} hours remaining` }
  }
}

function calculateCategoryCompatibilityScore(
  donation: Donation,
  ngo: NgoProfile
): { score: number; reason: string } {
  const preferredCategories = ngo.preferred_food_categories as string[] | null

  if (!preferredCategories || preferredCategories.length === 0) {
    return { score: 70, reason: 'No category preference specified' }
  }

  if (preferredCategories.includes(donation.food_category)) {
    return { score: 100, reason: 'Matches preferred food category' }
  }

  return { score: 40, reason: 'Does not match preferred categories' }
}

function calculateProximityScore(
  donation: Donation,
  ngo: NgoProfile
): { score: number; reason: string } {
  if (
    !donation.latitude ||
    !donation.longitude ||
    !ngo.latitude ||
    !ngo.longitude
  ) {
    return { score: 70, reason: 'Location data not available' }
  }

  const distance = calculateDistance(
    donation.latitude,
    donation.longitude,
    ngo.latitude,
    ngo.longitude
  )

  let score: number
  let reason: string

  if (distance < 5) {
    score = 100
    reason = `Very close — ${distance.toFixed(1)} km away`
  } else if (distance < 10) {
    score = 85
    reason = `Close — ${distance.toFixed(1)} km away`
  } else if (distance < 20) {
    score = 60
    reason = `Moderate distance — ${distance.toFixed(1)} km away`
  } else {
    score = 40
    reason = `Far — ${distance.toFixed(1)} km away`
  }

  return { score, reason }
}

export async function getNgoRecommendations(
  donationId: string,
  criteria: MatchingCriteria = DEFAULT_WEIGHTS
): Promise<NgoRecommendation[]> {
  // Fetch donation
  const { data: donation, error: donationError } = await supabase
    .from('donations')
    .select('*')
    .eq('id', donationId)
    .single()

  if (donationError) throw donationError

  // Get allocation summary to know remaining quantity
  const allocationSummary = await supabase.rpc('get_donation_allocation', {
    p_donation_id: donationId,
  })

  const remainingQuantity = allocationSummary.data?.remaining_quantity || donation.quantity

  // Fetch verified NGOs
  const ngos = await getVerifiedNgos()

  // Fetch all active demands
  const allDemands = await getAllActiveDemands()

  // Calculate scores for each NGO
  const recommendations: NgoRecommendation[] = []

  for (const ngo of ngos) {
    // Skip if NGO already has an accepted match for this donation
    const { data: existingMatch } = await supabase
      .from('matches')
      .select('id')
      .eq('donation_id', donationId)
      .eq('ngo_id', ngo.id)
      .in('status', ['accepted', 'collected', 'delivered'])
      .maybeSingle()

    if (existingMatch) continue

    // Get this NGO's demands
    const ngoDemands = allDemands.filter((d) => d.ngo_id === ngo.id)

    // Calculate individual scores
    const demandFit = calculateDemandFitScore(donation, ngo, ngoDemands)
    const capacity = calculateCapacityScore(donation, ngo)
    const pickup = calculatePickupFeasibilityScore(donation)
    const category = calculateCategoryCompatibilityScore(donation, ngo)
    const proximity = calculateProximityScore(donation, ngo)

    // Calculate weighted score
    const totalScore =
      (demandFit.score / 100) * criteria.demandFitWeight +
      (capacity.score / 100) * criteria.capacityWeight +
      (pickup.score / 100) * criteria.pickupFeasibilityWeight +
      (category.score / 100) * criteria.categoryCompatibilityWeight +
      (proximity.score / 100) * criteria.proximityWeight

    // Determine suggested quantity
    const matchingDemand = ngoDemands.find(
      (d) => d.food_category === donation.food_category && d.remaining_quantity > 0
    )
    const suggestedQuantity = Math.min(
      remainingQuantity,
      matchingDemand?.remaining_quantity || remainingQuantity,
      ngo.receiving_capacity || remainingQuantity
    )

    // Only include if score is above threshold (0.3 = 30%)
    if (totalScore >= 0.3) {
      recommendations.push({
        ngo,
        score: totalScore,
        reasons: {
          demandFit: demandFit.reason,
          capacity: capacity.reason,
          pickup: pickup.reason,
          category: category.reason,
          distance: proximity.reason,
        },
        suggestedQuantity,
        activeDemands: ngoDemands,
      })
    }
  }

  // Sort by score descending
  recommendations.sort((a, b) => b.score - a.score)

  return recommendations
}

export async function createMatch(
  donationId: string,
  ngoId: string,
  allocatedQuantity: number,
  matchingScore: number,
  matchReason: Record<string, string>
) {
  const { data, error } = await supabase
    .from('matches')
    .insert({
      donation_id: donationId,
      ngo_id: ngoId,
      allocated_quantity: allocatedQuantity,
      matching_score: matchingScore,
      match_reason: matchReason,
      status: 'offered',
    })
    .select()
    .single()

  if (error) throw error

  // Log event
  await supabase.from('rescue_events').insert({
    donation_id: donationId,
    match_id: data.id,
    event_type: 'match_created',
    description: `Match offered to NGO`,
    metadata: { allocated_quantity: allocatedQuantity, score: matchingScore },
  })

  return data
}

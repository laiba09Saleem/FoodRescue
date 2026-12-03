/**
 * Gemini AI integration — optional enhancement layer.
 * Core workflows never depend on this module.
 * All calls fail gracefully with deterministic fallbacks.
 */

interface GeminiExplanation {
  text: string
  isAI: boolean
}

export async function explainNgoRecommendation(
  ngoName: string,
  score: number,
  reasons: Record<string, string>
): Promise<GeminiExplanation> {
  // Deterministic fallback always available
  const fallback: GeminiExplanation = {
    text: generateDeterministicRecommendationExplanation(ngoName, score, reasons),
    isAI: false,
  }

  // Gemini integration is server-side only. This function returns
  // the deterministic explanation for client-side use.
  return fallback
}

export async function summarizeDonationUrgency(
  foodName: string,
  pickupDeadline: string,
  status: string
): Promise<GeminiExplanation> {
  const hoursLeft = (new Date(pickupDeadline).getTime() - Date.now()) / (1000 * 60 * 60)
  const fallback: GeminiExplanation = {
    text: generateDeterministicUrgencySummary(foodName, hoursLeft, status),
    isAI: false,
  }
  return fallback
}

export async function suggestRecoveryOptions(
  donationQuantity: number,
  allocatedQuantity: number,
  failureReason: string
): Promise<GeminiExplanation> {
  const remaining = donationQuantity - allocatedQuantity
  const fallback: GeminiExplanation = {
    text: generateDeterministicRecoverySuggestion(remaining, failureReason),
    isAI: false,
  }
  return fallback
}

function generateDeterministicRecommendationExplanation(
  ngoName: string,
  score: number,
  reasons: Record<string, string>
): string {
  const parts: string[] = [`${ngoName} is recommended with a match score of ${(score * 100).toFixed(0)}%.`]
  if (reasons.demandFit) parts.push(reasons.demandFit)
  if (reasons.capacity) parts.push(reasons.capacity)
  if (reasons.pickup) parts.push(reasons.pickup)
  return parts.join(' ')
}

function generateDeterministicUrgencySummary(
  foodName: string,
  hoursLeft: number,
  status: string
): string {
  if (hoursLeft < 0) return `${foodName} has passed its pickup deadline and is marked as expired.`
  if (hoursLeft < 2) return `${foodName} is critically urgent — less than 2 hours remain for pickup.`
  if (hoursLeft < 6) return `${foodName} needs urgent attention — only ${hoursLeft.toFixed(0)} hours remain before the pickup deadline.`
  if (hoursLeft < 24) return `${foodName} should be collected within the next ${hoursLeft.toFixed(0)} hours.`
  return `${foodName} is available with ${hoursLeft.toFixed(0)} hours remaining for pickup. Status: ${status}.`
}

function generateDeterministicRecoverySuggestion(
  remainingQuantity: number,
  failureReason: string
): string {
  return `${remainingQuantity} units remain unassigned after a ${failureReason}. ` +
    `Consider identifying available volunteers in the area or reaching out to alternative NGOs to accept the remaining allocation.`
}

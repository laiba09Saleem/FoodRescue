import React from 'react'

type BadgeVariant =
  | 'draft' | 'available' | 'partially_allocated' | 'fully_allocated'
  | 'in_rescue' | 'completed' | 'cancelled' | 'expired'
  | 'suggested' | 'offered' | 'accepted' | 'rejected' | 'collected' | 'delivered'
  | 'pending' | 'active' | 'verified' | 'failed' | 'assigned' | 'unavailable'
  | 'pickup_in_progress' | 'picked_up' | 'delivery_in_progress'
  | 'approved' | 'flagged'

const variantStyles: Record<BadgeVariant, string> = {
  draft: 'bg-gray-100 text-gray-700',
  available: 'bg-mint text-forest',
  partially_allocated: 'bg-blue-100 text-blue-800',
  fully_allocated: 'bg-indigo-100 text-indigo-800',
  in_rescue: 'bg-amber-100 text-amber-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
  expired: 'bg-gray-200 text-gray-600',
  suggested: 'bg-blue-50 text-blue-700',
  offered: 'bg-indigo-100 text-indigo-700',
  accepted: 'bg-mint text-forest',
  rejected: 'bg-red-100 text-red-700',
  collected: 'bg-amber-100 text-amber-800',
  delivered: 'bg-green-100 text-green-800',
  pending: 'bg-yellow-100 text-yellow-800',
  active: 'bg-mint text-forest',
  verified: 'bg-green-100 text-green-800',
  failed: 'bg-coral/10 text-coral',
  assigned: 'bg-blue-100 text-blue-800',
  unavailable: 'bg-gray-100 text-gray-600',
  pickup_in_progress: 'bg-amber-100 text-amber-800',
  picked_up: 'bg-teal-100 text-teal-800',
  delivery_in_progress: 'bg-purple-100 text-purple-800',
  approved: 'bg-green-100 text-green-800',
  flagged: 'bg-coral/10 text-coral',
}

const labels: Partial<Record<BadgeVariant, string>> = {
  partially_allocated: 'Partially Allocated',
  fully_allocated: 'Fully Allocated',
  in_rescue: 'In Rescue',
  pickup_in_progress: 'Pickup In Progress',
  picked_up: 'Picked Up',
  delivery_in_progress: 'Delivery In Progress',
}

interface StatusBadgeProps {
  status: string
  className?: string
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const variant = status as BadgeVariant
  const styles = variantStyles[variant] ?? 'bg-gray-100 text-gray-600'
  const label = labels[variant] ?? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ')

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles} ${className}`}>
      {label}
    </span>
  )
}

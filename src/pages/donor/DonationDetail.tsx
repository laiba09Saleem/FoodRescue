import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/common/Button'
import { LoadingState } from '@/components/common/LoadingState'
import { Modal } from '@/components/common/Modal'
import { RescueFlow2D } from '@/components/common/RescueFlow2D'
import { Home, Plus, Package, TrendingUp, ArrowLeft, Users, AlertTriangle, XCircle } from 'lucide-react'
import { getDonationDetailBundle, updateDonationStatus, canTransition } from '@/services/donation.service'
import { getNgoRecommendations, createMatch } from '@/services/matching.service'
import { Donation, DonationStatus } from '@/types/database.types'
import { formatDateTime } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Overview', href: '/donor/dashboard', icon: Home },
  { label: 'Create Donation', href: '/donor/create', icon: Plus },
  { label: 'My Donations', href: '/donor/donations', icon: Package },
  { label: 'Impact', href: '/donor/impact', icon: TrendingUp },
]

export function DonationDetail() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [donation, setDonation] = useState<Donation | null>(null)
  const [matches, setMatches] = useState<any[]>([])
  const [recommendations, setRecommendations] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showMatchModal, setShowMatchModal] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [selectedRec, setSelectedRec] = useState<any>(null)
  const [matchQty, setMatchQty] = useState(0)
  const [matchLoading, setMatchLoading] = useState(false)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [allocation, setAllocation] = useState({ total: 0, allocated: 0, remaining: 0 })

  useEffect(() => { if (id) loadData(id) }, [id])

  const loadData = async (donationId: string) => {
    try {
      setLoading(true)
      const [bundle, recs] = await Promise.all([
        getDonationDetailBundle(donationId),
        getNgoRecommendations(donationId).catch(() => []),
      ])
      setDonation(bundle.donation)
      setMatches(bundle.matches)
      setEvents(bundle.events)
      setRecommendations(recs)

      const accepted = bundle.matches.filter((x: any) => ['accepted', 'collected', 'delivered'].includes(x.status))
      const allocatedQty = accepted.reduce((s: number, x: any) => s + x.allocated_quantity, 0)
      setAllocation({ total: bundle.donation.quantity, allocated: allocatedQty, remaining: bundle.donation.quantity - allocatedQty })
    } catch (err: any) {
      console.error(err)
      setActionError(err.message || 'Failed to load donation details')
    } finally {
      setLoading(false)
    }
  }

  const handleOffer = async () => {
    if (!donation || !selectedRec || matchQty <= 0) return
    setMatchLoading(true)
    setActionError(null)
    try {
      await createMatch(donation.id, selectedRec.ngo.id, matchQty, selectedRec.score, selectedRec.reasons)
      setShowMatchModal(false)
      await loadData(donation.id)
    } catch (err: any) {
      setActionError(err.message || 'Failed to send offer')
    } finally {
      setMatchLoading(false)
    }
  }

  const handleCancelDonation = async () => {
    if (!donation) return
    setCancelLoading(true)
    setActionError(null)
    try {
      await updateDonationStatus(donation.id, 'cancelled', profile?.id)
      setShowCancelModal(false)
      await loadData(donation.id)
    } catch (err: any) {
      setActionError(err.message || 'Failed to cancel donation')
    } finally {
      setCancelLoading(false)
    }
  }

  if (loading) return <AppLayout navItems={NAV_ITEMS} roleName="Food Donor"><LoadingState /></AppLayout>
  if (!donation) return <AppLayout navItems={NAV_ITEMS} roleName="Food Donor"><div className="card"><p>Donation not found</p></div></AppLayout>

  const pct = allocation.total > 0 ? Math.round((allocation.allocated / allocation.total) * 100) : 0
  const isActive = ['available', 'partially_allocated'].includes(donation.status)
  const hoursLeft = (new Date(donation.pickup_deadline).getTime() - Date.now()) / 3600000

  return (
    <AppLayout navItems={NAV_ITEMS} roleName="Food Donor">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/donor/donations')} className="text-gray-500 hover:text-fresh transition">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-heading font-bold text-darktext">{donation.food_name}</h1>
              <StatusBadge status={donation.status} />
            </div>
            <p className="text-gray-500 text-sm mt-1">{donation.pickup_address}</p>
          </div>
          {canTransition(donation.status as DonationStatus, 'cancelled') && (
            <Button variant="danger" size="sm" onClick={() => setShowCancelModal(true)}>
              <XCircle className="w-4 h-4" />
              Cancel Donation
            </Button>
          )}
        </div>

        {actionError && (
          <div className="p-4 bg-coral/10 border border-coral/20 rounded-lg text-sm text-coral">
            {actionError}
          </div>
        )}

        {/* 2D Live Rescue Flow */}
        {(() => {
          const allAssignments = matches.flatMap((m: any) => m.assignments || [])
          const primaryAssign = allAssignments.find((a: any) => !['cancelled', 'rejected', 'failed'].includes(a.pickup_status))
          return (
            <RescueFlow2D
              donationStatus={donation.status}
              pickupStatus={primaryAssign?.pickup_status}
              deliveryStatus={primaryAssign?.delivery_status}
            />
          )
        })()}

        {/* Urgency warning */}
        {isActive && hoursLeft < 6 && hoursLeft > 0 && (
          <div className="p-4 bg-amber/10 border border-amber/30 rounded-lg flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber flex-shrink-0 mt-0.5" />
            <p className="text-sm text-darktext font-medium">
              {hoursLeft < 2
                ? `Critically urgent — less than ${Math.round(hoursLeft * 60)} minutes remaining!`
                : `Urgent — only ${hoursLeft.toFixed(1)} hours until pickup deadline.`}
            </p>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left — details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Donation info */}
            <div className="card">
              <h2 className="text-lg font-heading font-semibold text-darktext mb-4">Donation Details</h2>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div><dt className="text-gray-500">Category</dt><dd className="font-medium capitalize">{donation.food_category.replace('_', ' ')}</dd></div>
                <div><dt className="text-gray-500">Quantity</dt><dd className="font-medium">{donation.quantity} {donation.unit}</dd></div>
                <div><dt className="text-gray-500">Pickup Deadline</dt><dd className="font-medium">{formatDateTime(donation.pickup_deadline)}</dd></div>
                <div><dt className="text-gray-500">Storage</dt><dd className="font-medium">{donation.storage_conditions || '—'}</dd></div>
                <div><dt className="text-gray-500">Packaging</dt><dd className="font-medium">{donation.packaging_status || '—'}</dd></div>
                <div><dt className="text-gray-500">City</dt><dd className="font-medium">{donation.city}</dd></div>
              </dl>
            </div>

            {/* Allocation bar */}
            <div className="card">
              <h2 className="text-lg font-heading font-semibold text-darktext mb-4">Allocation Status</h2>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Allocated: <strong>{allocation.allocated} {donation.unit}</strong></span>
                <span className="text-gray-600">Remaining: <strong className={allocation.remaining > 0 ? 'text-amber' : 'text-green-600'}>{allocation.remaining} {donation.unit}</strong></span>
              </div>
              <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-fresh rounded-full transition-all" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-xs text-gray-400 mt-2">{pct}% allocated</p>

              {/* All matches */}
              {matches.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">NGO Matches & Offers</p>
                  {matches.map((m: any) => {
                    const activeAssignment = (m.assignments || []).find((a: any) => !['cancelled', 'rejected', 'failed'].includes(a.pickup_status))
                    return (
                      <div key={m.id} className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 p-3 bg-mint/30 rounded-lg text-sm">
                        <div>
                          <span className="font-medium">{m.ngo_profiles?.organization_name}</span>
                          {activeAssignment && (
                            <p className="text-xs text-gray-600 mt-0.5">
                              {activeAssignment.volunteer_name ? `Volunteer: ${activeAssignment.volunteer_name} • ` : ''}
                              Pickup: <span className="capitalize font-medium">{activeAssignment.pickup_status.replace(/_/g, ' ')}</span>
                              {' • '}
                              Delivery: <span className="capitalize font-medium">{activeAssignment.delivery_status.replace(/_/g, ' ')}</span>
                              {!activeAssignment.volunteer_id && ' (Awaiting volunteer)'}
                            </p>
                          )}
                          {m.rejection_reason && (
                            <p className="text-xs text-coral mt-0.5">Reason: {m.rejection_reason}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span>{m.allocated_quantity} {donation.unit}</span>
                          <StatusBadge status={m.status} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* NGO Recommendations */}
            {isActive && allocation.remaining > 0 && (
              <div className="card">
                <div className="flex items-center gap-2 mb-4">
                  <Users className="w-5 h-5 text-fresh" />
                  <h2 className="text-lg font-heading font-semibold text-darktext">
                    NGO Recommendations
                    {allocation.remaining < allocation.total && (
                      <span className="ml-2 text-sm text-amber font-normal">
                        ({allocation.remaining} {donation.unit} remaining)
                      </span>
                    )}
                  </h2>
                </div>
                {recommendations.length === 0 ? (
                  <p className="text-gray-500 text-sm">No suitable NGOs found at this time.</p>
                ) : (
                  <div className="space-y-3">
                    {recommendations.slice(0, 5).map((rec: any) => (
                      <div key={rec.ngo.id} className="p-4 border border-gray-100 rounded-lg hover:border-fresh/30 transition">
                        <div className="flex justify-between items-start gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-darktext">{rec.ngo.organization_name}</span>
                            </div>
                            <div className="flex gap-3 mt-1 text-xs text-gray-500">
                              <span>Capacity: {rec.ngo.receiving_capacity || 'N/A'}</span>
                              <span>Suggested: {rec.suggestedQuantity} {donation.unit}</span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">{rec.reasons.demandFit}</p>
                            <p className="text-xs text-gray-400">{rec.reasons.distance}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="text-lg font-bold text-fresh">{(rec.score * 100).toFixed(0)}%</div>
                            <div className="text-xs text-gray-400">match score</div>
                            <Button size="sm" variant="primary" className="mt-2"
                              onClick={() => { setSelectedRec(rec); setMatchQty(rec.suggestedQuantity); setShowMatchModal(true) }}>
                              Offer
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right — event timeline */}
          <div className="card h-fit">
            <h2 className="text-lg font-heading font-semibold text-darktext mb-4">Rescue Timeline</h2>
            {events.length === 0 ? (
              <p className="text-gray-500 text-sm">No events yet.</p>
            ) : (
              <div className="space-y-3">
                {events.map((ev: any) => (
                  <div key={ev.id} className="flex gap-3">
                    <div className="w-2 h-2 rounded-full bg-fresh mt-1.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-darktext capitalize">
                        {ev.event_type.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-gray-500">{ev.description}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(ev.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cancel Donation Modal */}
      <Modal isOpen={showCancelModal} onClose={() => setShowCancelModal(false)} title="Cancel Donation">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Are you sure you want to cancel <strong>{donation.food_name}</strong>? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowCancelModal(false)}>Keep Donation</Button>
            <Button variant="danger" className="flex-1" isLoading={cancelLoading} onClick={handleCancelDonation}>
              Yes, Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* Offer to NGO Modal */}
      <Modal isOpen={showMatchModal} onClose={() => setShowMatchModal(false)} title="Offer Donation to NGO">
        {selectedRec && (
          <div className="space-y-4">
            <div className="p-4 bg-mint/30 rounded-lg">
              <p className="font-semibold text-darktext">{selectedRec.ngo.organization_name}</p>
              <p className="text-sm text-gray-600 mt-1">Match score: <strong>{(selectedRec.score * 100).toFixed(0)}%</strong></p>
              <p className="text-xs text-gray-500 mt-1">{selectedRec.reasons.demandFit}</p>
            </div>
            <div>
              <label className="label">Quantity to offer ({donation.unit})</label>
              <input type="number" className="input" min="1" max={allocation.remaining}
                value={matchQty} onChange={e => setMatchQty(parseInt(e.target.value) || 0)} />
              <p className="text-xs text-gray-400 mt-1">Max available: {allocation.remaining} {donation.unit}</p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowMatchModal(false)}>Cancel</Button>
              <Button variant="primary" className="flex-1" isLoading={matchLoading}
                disabled={matchQty <= 0 || matchQty > allocation.remaining}
                onClick={handleOffer}>
                Send Offer
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  )
}

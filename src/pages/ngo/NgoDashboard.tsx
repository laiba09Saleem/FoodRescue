import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/common/Button'
import { LoadingState } from '@/components/common/LoadingState'
import { EmptyState } from '@/components/common/EmptyState'
import { Modal } from '@/components/common/Modal'
import { Home, Heart, Package, TrendingUp, Clock, Users, AlertCircle } from 'lucide-react'
import { getNgoProfile, createNgoDemand, getNgoDemands, getNgoAcceptedMatches, getNgoOfferedMatches, acceptMatch, rejectMatch } from '@/services/ngo.service'
import { getAvailableDonations } from '@/services/donation.service'
import { Donation, NgoDemand } from '@/types/database.types'
import { formatDateTime } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Overview', href: '/ngo/dashboard', icon: Home },
  { label: 'Available Donations', href: '/ngo/donations', icon: Package },
  { label: 'My Demands', href: '/ngo/demands', icon: Heart },
  { label: 'Accepted Donations', href: '/ngo/accepted', icon: TrendingUp },
  { label: 'History', href: '/ngo/history', icon: Clock },
]

const FOOD_CATEGORIES = [
  { value: 'cooked_meals', label: 'Cooked Meals' },
  { value: 'bread', label: 'Bread & Bakery' },
  { value: 'rice', label: 'Rice & Grains' },
  { value: 'vegetables', label: 'Vegetables' },
  { value: 'fruit', label: 'Fruit' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'desserts', label: 'Desserts' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'other', label: 'Other' },
]

export function NgoDashboard() {
  const { profile } = useAuth()
  const [ngoProfile, setNgoProfile] = useState<any>(null)
  const [demands, setDemands] = useState<NgoDemand[]>([])
  const [availableDonations, setAvailableDonations] = useState<Donation[]>([])
  const [offeredMatches, setOfferedMatches] = useState<any[]>([])
  const [acceptedMatches, setAcceptedMatches] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showDemandModal, setShowDemandModal] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [demandForm, setDemandForm] = useState({
    food_category: 'cooked_meals',
    requested_quantity: 100,
    required_by: '',
  })
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    loadData()
  }, [profile])

  const loadData = async () => {
    if (!profile) return
    try {
      setLoading(true)
      const ngo = await getNgoProfile(profile.id)
      if (!ngo) return
      setNgoProfile(ngo)

      const [d, av, om, am] = await Promise.all([
        getNgoDemands(ngo.id),
        getAvailableDonations(),
        getNgoOfferedMatches(ngo.id),
        getNgoAcceptedMatches(ngo.id),
      ])
      setDemands(d)
      setAvailableDonations(av)
      setOfferedMatches(om)
      setAcceptedMatches(am)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateDemand = async () => {
    if (!ngoProfile) return
    setActionLoading(true)
    try {
      await createNgoDemand(ngoProfile.id, demandForm)
      await loadData()
      setShowDemandModal(false)
    } catch (err: any) {
      alert(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  const handleAcceptMatch = async (matchId: string) => {
    if (!profile) return
    setActionLoading(true)
    try {
      const result = await acceptMatch(matchId, profile.id)
      if (!result.success) throw new Error(result.error)
      await loadData()
    } catch (err: any) {
      alert(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  const handleRejectMatch = async () => {
    if (!profile || !selectedMatchId || !rejectReason.trim()) return
    setActionLoading(true)
    try {
      await rejectMatch(selectedMatchId, rejectReason, profile.id)
      await loadData()
      setShowRejectModal(false)
      setRejectReason('')
    } catch (err: any) {
      alert(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  const activeDemandTotal = demands.filter(d => d.demand_status === 'active').reduce((sum, d) => sum + d.remaining_quantity, 0)

  return (
    <AppLayout navItems={NAV_ITEMS} roleName="NGO Organization">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-3xl font-heading font-bold text-darktext">
                {ngoProfile?.organization_name || 'NGO Dashboard'}
              </h1>
              {ngoProfile?.is_demo && (
                <span className="text-xs bg-amber/20 text-amber font-medium px-2 py-0.5 rounded-full">DEMO</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={ngoProfile?.verification_status || 'pending'} />
              {ngoProfile?.verification_status !== 'verified' && (
                <span className="text-xs text-gray-500">Verification pending</span>
              )}
            </div>
          </div>
          <Button variant="primary" onClick={() => setShowDemandModal(true)}>
            <Heart className="w-4 h-4" />
            Publish Demand
          </Button>
        </div>

        {loading ? (
          <LoadingState message="Loading NGO dashboard..." />
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Active Demand" value={`${activeDemandTotal} meals`} icon={Heart} iconColor="text-fresh" />
              <StatCard title="Available Donations" value={availableDonations.length} icon={Package} iconColor="text-amber" iconBgColor="bg-amber/10" />
              <StatCard title="Pending Offers" value={offeredMatches.length} icon={Clock} iconColor="text-blue-500" iconBgColor="bg-blue-50" />
              <StatCard title="Accepted" value={acceptedMatches.length} icon={TrendingUp} iconColor="text-green-600" iconBgColor="bg-green-50" />
            </div>

            {/* Pending Offers */}
            {offeredMatches.length > 0 && (
              <div className="card">
                <h2 className="text-xl font-heading font-semibold text-darktext mb-4">
                  Pending Donation Offers
                  <span className="ml-2 text-sm bg-amber/20 text-amber px-2 py-0.5 rounded-full">{offeredMatches.length}</span>
                </h2>
                <div className="space-y-3">
                  {offeredMatches.map((match: any) => (
                    <div key={match.id} className="p-4 border border-gray-100 rounded-lg">
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                        <div className="flex-1">
                          <h3 className="font-medium text-darktext">{match.donations?.food_name}</h3>
                          <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
                            <span className="bg-mint/50 px-2 py-0.5 rounded">
                              {match.allocated_quantity} {match.donations?.unit}
                            </span>
                            <span>Pickup by: {formatDateTime(match.donations?.pickup_deadline)}</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">{match.donations?.pickup_address}</p>
                          {match.donations?.storage_conditions && (
                            <p className="text-xs text-gray-500 mt-1">Storage: {match.donations.storage_conditions}</p>
                          )}
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto">
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={actionLoading}
                            onClick={() => handleAcceptMatch(match.id)}
                            className="flex-1 sm:flex-none"
                          >
                            Accept
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => { setSelectedMatchId(match.id); setShowRejectModal(true) }}
                            className="flex-1 sm:flex-none"
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Available Donations */}
            <div className="card">
              <h2 className="text-xl font-heading font-semibold text-darktext mb-4">Available Donations Nearby</h2>
              {availableDonations.length === 0 ? (
                <EmptyState icon={Package} title="No donations available" description="Check back soon for new donation listings" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="text-left py-3 px-2 text-gray-500 font-medium">Food Item</th>
                        <th className="text-left py-3 px-2 text-gray-500 font-medium">Quantity</th>
                        <th className="text-left py-3 px-2 text-gray-500 font-medium hidden sm:table-cell">Deadline</th>
                        <th className="text-left py-3 px-2 text-gray-500 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availableDonations.slice(0, 8).map((donation) => (
                        <tr key={donation.id} className="border-b border-gray-50 hover:bg-gray-50 transition">
                          <td className="py-3 px-2">
                            <div className="font-medium text-darktext">{donation.food_name}</div>
                            <div className="text-xs text-gray-500">{donation.food_category}</div>
                          </td>
                          <td className="py-3 px-2">{donation.quantity} {donation.unit}</td>
                          <td className="py-3 px-2 hidden sm:table-cell text-gray-600">{formatDateTime(donation.pickup_deadline)}</td>
                          <td className="py-3 px-2"><StatusBadge status={donation.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Active Demands */}
            <div className="card">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-heading font-semibold text-darktext">Active Demands</h2>
                <Button variant="outline" size="sm" onClick={() => setShowDemandModal(true)}>
                  Add Demand
                </Button>
              </div>
              {demands.filter(d => d.demand_status === 'active').length === 0 ? (
                <EmptyState icon={Heart} title="No active demands" description="Publish your food requirements to receive matching donations" action={{ label: 'Publish Demand', onClick: () => setShowDemandModal(true) }} />
              ) : (
                <div className="space-y-2">
                  {demands.filter(d => d.demand_status === 'active').map((demand) => (
                    <div key={demand.id} className="p-3 border border-gray-100 rounded-lg flex justify-between items-center">
                      <div>
                        <span className="font-medium text-darktext text-sm">{demand.food_category}</span>
                        <div className="text-xs text-gray-500 mt-0.5">
                          Remaining: {demand.remaining_quantity} / {demand.requested_quantity}
                        </div>
                      </div>
                      <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-fresh rounded-full"
                          style={{ width: `${((demand.requested_quantity - demand.remaining_quantity) / demand.requested_quantity) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Create Demand Modal */}
      <Modal isOpen={showDemandModal} onClose={() => setShowDemandModal(false)} title="Publish Food Demand">
        <div className="space-y-4">
          <div>
            <label className="label">Food Category</label>
            <select
              className="input"
              value={demandForm.food_category}
              onChange={(e) => setDemandForm({ ...demandForm, food_category: e.target.value })}
            >
              {FOOD_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Requested Quantity</label>
            <input
              type="number"
              className="input"
              min="1"
              value={demandForm.requested_quantity}
              onChange={(e) => setDemandForm({ ...demandForm, requested_quantity: parseInt(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="label">Required By (Optional)</label>
            <input
              type="datetime-local"
              className="input"
              value={demandForm.required_by}
              onChange={(e) => setDemandForm({ ...demandForm, required_by: e.target.value })}
            />
          </div>
          <div className="flex gap-3 mt-6">
            <Button variant="outline" className="flex-1" onClick={() => setShowDemandModal(false)}>Cancel</Button>
            <Button variant="primary" className="flex-1" isLoading={actionLoading} onClick={handleCreateDemand}>Publish Demand</Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal isOpen={showRejectModal} onClose={() => setShowRejectModal(false)} title="Reject Donation Offer">
        <div className="space-y-4">
          <div className="p-3 bg-amber/10 rounded-lg flex gap-2">
            <AlertCircle className="w-5 h-5 text-amber flex-shrink-0" />
            <p className="text-sm text-darktext">Please provide a reason for rejecting this offer. This helps donors understand your decision.</p>
          </div>
          <div>
            <label className="label">Reason for Rejection</label>
            <textarea
              className="input resize-none"
              rows={3}
              placeholder="e.g., Already have sufficient supply, cannot receive at this time..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowRejectModal(false)}>Cancel</Button>
            <Button variant="danger" className="flex-1" isLoading={actionLoading} disabled={!rejectReason.trim()} onClick={handleRejectMatch}>Confirm Rejection</Button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  )
}

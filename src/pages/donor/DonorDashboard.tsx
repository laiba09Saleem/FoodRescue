import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/common/Button'
import { LoadingState } from '@/components/common/LoadingState'
import { EmptyState } from '@/components/common/EmptyState'
import { Home, Plus, Package, TrendingUp, Clock, CheckCircle } from 'lucide-react'
import { getDonorProfile, getDonorDonations } from '@/services/donation.service'
import { Donation } from '@/types/database.types'
import { formatDateTime } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Overview', href: '/donor/dashboard', icon: Home },
  { label: 'Create Donation', href: '/donor/create', icon: Plus },
  { label: 'My Donations', href: '/donor/donations', icon: Package },
  { label: 'Impact', href: '/donor/impact', icon: TrendingUp },
]

export function DonorDashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [donations, setDonations] = useState<Donation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadData()
  }, [profile])

  const loadData = async () => {
    if (!profile) return

    try {
      setLoading(true)
      const donorProfile = await getDonorProfile(profile.id)
      if (!donorProfile) {
        setError('Donor profile not found')
        return
      }

      const donationsData = await getDonorDonations(donorProfile.id)
      setDonations(donationsData)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const stats = {
    totalDonations: donations.length,
    activeDonations: donations.filter(d => ['available', 'partially_allocated', 'fully_allocated', 'in_rescue'].includes(d.status)).length,
    completedDonations: donations.filter(d => d.status === 'completed').length,
    totalMeals: donations.reduce((sum, d) => sum + d.quantity, 0),
  }

  const recentDonations = donations.slice(0, 5)

  return (
    <AppLayout navItems={NAV_ITEMS} roleName="Food Donor">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold text-darktext">Welcome Back!</h1>
            <p className="text-gray-600 mt-1">Manage your food donations and track their impact</p>
          </div>
          <Button variant="primary" className="w-full sm:w-auto" onClick={() => navigate('/donor/create')}>
            <Plus className="w-5 h-5" />
            New Donation
          </Button>
        </div>

        {loading ? (
          <LoadingState message="Loading your dashboard..." />
        ) : error ? (
          <div className="card">
            <p className="text-coral">{error}</p>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Donations"
                value={stats.totalDonations}
                icon={Package}
                iconBgColor="bg-fresh/10"
                iconColor="text-fresh"
              />
              <StatCard
                title="Active Donations"
                value={stats.activeDonations}
                icon={Clock}
                iconBgColor="bg-amber/10"
                iconColor="text-amber"
              />
              <StatCard
                title="Completed"
                value={stats.completedDonations}
                icon={CheckCircle}
                iconBgColor="bg-green-100"
                iconColor="text-green-600"
              />
              <StatCard
                title="Total Meals"
                value={stats.totalMeals}
                icon={TrendingUp}
                iconBgColor="bg-forest/10"
                iconColor="text-forest"
              />
            </div>

            {/* Recent Donations */}
            <div className="card">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-heading font-semibold text-darktext">Recent Donations</h2>
                <a href="/donor/donations" className="text-fresh hover:text-fresh-dark text-sm font-medium"
                  onClick={e => { e.preventDefault(); navigate('/donor/donations') }}>
                  View All →
                </a>
              </div>

              {recentDonations.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="No donations yet"
                  description="Create your first donation to get started rescuing food"
                  action={{
                    label: 'Create Donation',
                    onClick: () => window.location.href = '/donor/create',
                  }}
                />
              ) : (
                <div className="space-y-3">
                  {recentDonations.map((donation) => (
                    <div
                      key={donation.id}
                      className="p-4 border border-gray-100 rounded-lg hover:border-fresh/30 transition cursor-pointer"
                      onClick={() => navigate(`/donor/donation/${donation.id}`)}
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-darktext truncate">{donation.food_name}</h3>
                          <p className="text-sm text-gray-500 mt-1">
                            {donation.quantity} {donation.unit} • {donation.food_category}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            Pickup by: {formatDateTime(donation.pickup_deadline)}
                          </p>
                        </div>
                        <StatusBadge status={donation.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="card bg-gradient-to-br from-fresh/5 to-forest/5">
              <h2 className="text-lg font-heading font-semibold text-darktext mb-4">Quick Actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button className="p-4 bg-white rounded-lg border border-gray-100 hover:border-fresh/30 transition text-left"
                  onClick={() => navigate('/donor/create')}>
                  <Plus className="w-5 h-5 text-fresh mb-2" />
                  <div className="font-medium text-darktext text-sm">Create New Donation</div>
                  <div className="text-xs text-gray-500 mt-1">List surplus food for rescue</div>
                </button>
                <button className="p-4 bg-white rounded-lg border border-gray-100 hover:border-fresh/30 transition text-left"
                  onClick={() => navigate('/donor/impact')}>
                  <TrendingUp className="w-5 h-5 text-forest mb-2" />
                  <div className="font-medium text-darktext text-sm">View Impact Report</div>
                  <div className="text-xs text-gray-500 mt-1">See your contribution</div>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  )
}

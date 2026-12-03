import { useState, useEffect } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { LoadingState } from '@/components/common/LoadingState'
import { Home, Users, Heart, Package, Truck, TrendingUp, AlertTriangle, Shield } from 'lucide-react'
import { getAllDonations } from '@/services/donation.service'
import { supabase } from '@/lib/supabase'

const NAV_ITEMS = [
  { label: 'Overview', href: '/admin/dashboard', icon: Home },
  { label: 'Donors', href: '/admin/donors', icon: Users },
  { label: 'NGOs', href: '/admin/ngos', icon: Heart },
  { label: 'Donations', href: '/admin/donations', icon: Package },
  { label: 'Assignments', href: '/admin/assignments', icon: Truck },
  { label: 'Failed Rescues', href: '/admin/failed', icon: AlertTriangle },
  { label: 'Impact', href: '/admin/impact', icon: TrendingUp },
]

export function AdminDashboard() {
  const [stats, setStats] = useState({
    totalDonors: 0,
    verifiedNgos: 0,
    totalDonations: 0,
    activeRescues: 0,
    completedRescues: 0,
    failedPickups: 0,
    totalMealsRescued: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)

      const [donorsRes, ngosRes, donationsData, assignmentsRes] = await Promise.all([
        supabase.from('donor_profiles').select('id', { count: 'exact', head: true }),
        supabase.from('ngo_profiles').select('id', { count: 'exact', head: true }).eq('verification_status', 'verified'),
        getAllDonations(),
        supabase.from('assignments').select('*'),
      ])

      const donations = donationsData || []
      const assignments = assignmentsRes.data || []

      setStats({
        totalDonors: donorsRes.count || 0,
        verifiedNgos: ngosRes.count || 0,
        totalDonations: donations.length,
        activeRescues: donations.filter(d => ['available', 'partially_allocated', 'fully_allocated', 'in_rescue'].includes(d.status)).length,
        completedRescues: donations.filter(d => d.status === 'completed').length,
        failedPickups: assignments.filter(a => ['cancelled', 'failed'].includes(a.pickup_status)).length,
        totalMealsRescued: donations.filter(d => d.status === 'completed').reduce((sum, d) => sum + d.quantity, 0),
      })
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppLayout navItems={NAV_ITEMS} roleName="Administrator">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8 text-coral" />
          <div>
            <h1 className="text-3xl font-heading font-bold text-darktext">Admin Dashboard</h1>
            <p className="text-gray-600">System monitoring and operations management</p>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading admin dashboard..." />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Total Donors" value={stats.totalDonors} icon={Users} iconColor="text-fresh" />
              <StatCard title="Verified NGOs" value={stats.verifiedNgos} icon={Heart} iconColor="text-forest" iconBgColor="bg-forest/10" />
              <StatCard title="Total Donations" value={stats.totalDonations} icon={Package} iconColor="text-amber" iconBgColor="bg-amber/10" />
              <StatCard title="Active Rescues" value={stats.activeRescues} icon={Truck} iconColor="text-blue-500" iconBgColor="bg-blue-50" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard title="Completed" value={stats.completedRescues} icon={TrendingUp} iconColor="text-green-600" iconBgColor="bg-green-50" />
              <StatCard title="Failed Pickups" value={stats.failedPickups} icon={AlertTriangle} iconColor="text-coral" iconBgColor="bg-coral/10" />
              <StatCard title="Total Meals Rescued" value={stats.totalMealsRescued.toLocaleString()} icon={Heart} iconColor="text-fresh" />
            </div>

            <div className="card bg-gradient-to-br from-forest/5 to-fresh/5">
              <h2 className="text-xl font-heading font-semibold text-darktext mb-4">Quick Actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button className="p-4 bg-white rounded-lg border border-gray-100 hover:border-fresh/30 transition text-left">
                  <Heart className="w-5 h-5 text-fresh mb-2" />
                  <div className="font-medium text-darktext text-sm">Verify NGOs</div>
                  <div className="text-xs text-gray-500 mt-1">Review pending registrations</div>
                </button>
                <button className="p-4 bg-white rounded-lg border border-gray-100 hover:border-coral/30 transition text-left">
                  <AlertTriangle className="w-5 h-5 text-coral mb-2" />
                  <div className="font-medium text-darktext text-sm">Failed Rescues</div>
                  <div className="text-xs text-gray-500 mt-1">Reassign cancelled pickups</div>
                </button>
                <button className="p-4 bg-white rounded-lg border border-gray-100 hover:border-fresh/30 transition text-left">
                  <TrendingUp className="w-5 h-5 text-forest mb-2" />
                  <div className="font-medium text-darktext text-sm">Impact Report</div>
                  <div className="text-xs text-gray-500 mt-1">View complete analytics</div>
                </button>
              </div>
            </div>

            <div className="card">
              <h2 className="text-xl font-heading font-semibold text-darktext mb-4">System Health</h2>
              <div className="space-y-2">
                <div className="flex justify-between items-center p-3 border border-gray-100 rounded-lg">
                  <span className="text-sm text-gray-600">Database Connection</span>
                  <StatusBadge status="active" />
                </div>
                <div className="flex justify-between items-center p-3 border border-gray-100 rounded-lg">
                  <span className="text-sm text-gray-600">Authentication Service</span>
                  <StatusBadge status="active" />
                </div>
                <div className="flex justify-between items-center p-3 border border-gray-100 rounded-lg">
                  <span className="text-sm text-gray-600">Matching Engine</span>
                  <StatusBadge status="active" />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  )
}

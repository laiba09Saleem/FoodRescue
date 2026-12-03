import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/common/Button'
import { LoadingState } from '@/components/common/LoadingState'
import { EmptyState } from '@/components/common/EmptyState'
import { Home, Truck, CheckCircle, Package, TrendingUp, AlertCircle } from 'lucide-react'
import { getVolunteerProfile, getVolunteerAssignments, acceptAssignment, cancelAssignment, confirmPickup, verifyDelivery } from '@/services/volunteer.service'
import { Assignment } from '@/types/database.types'
import { formatDateTime } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Overview', href: '/volunteer/dashboard', icon: Home },
  { label: 'Available Tasks', href: '/volunteer/tasks', icon: Package },
  { label: 'My Assignments', href: '/volunteer/assignments', icon: Truck },
  { label: 'History', href: '/volunteer/history', icon: TrendingUp },
]

export function VolunteerDashboard() {
  const { profile } = useAuth()
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(true)
  const [volunteerProfile, setVolunteerProfile] = useState<any>(null)

  useEffect(() => {
    loadData()
  }, [profile])

  const loadData = async () => {
    if (!profile) return
    try {
      setLoading(true)
      const vp = await getVolunteerProfile(profile.id)
      if (!vp) return
      setVolunteerProfile(vp)
      const assignmentsData = await getVolunteerAssignments(vp.id)
      setAssignments(assignmentsData)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const stats = {
    pending: assignments.filter(a => a.pickup_status === 'pending').length,
    active: assignments.filter(a => ['accepted', 'pickup_in_progress', 'picked_up'].includes(a.pickup_status)).length,
    completed: assignments.filter(a => a.delivery_status === 'delivered').length,
  }

  return (
    <AppLayout navItems={NAV_ITEMS} roleName="Volunteer">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-heading font-bold text-darktext">Volunteer Dashboard</h1>
          <div className="flex items-center gap-2 mt-2">
            <StatusBadge status={volunteerProfile?.availability_status || 'available'} />
            <span className="text-sm text-gray-600">{volunteerProfile?.transport_type || 'N/A'}</span>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading assignments..." />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard title="Pending" value={stats.pending} icon={AlertCircle} iconColor="text-amber" iconBgColor="bg-amber/10" />
              <StatCard title="Active" value={stats.active} icon={Truck} iconColor="text-fresh" />
              <StatCard title="Completed" value={stats.completed} icon={CheckCircle} iconColor="text-green-600" iconBgColor="bg-green-50" />
            </div>

            <div className="card">
              <h2 className="text-xl font-heading font-semibold text-darktext mb-4">My Assignments</h2>
              {assignments.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="No assignments yet"
                  description="Check available tasks to accept new pickup assignments"
                />
              ) : (
                <div className="space-y-3">
                  {assignments.map((assignment: any) => (
                    <div key={assignment.id} className="p-4 border border-gray-100 rounded-lg">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1">
                          <h3 className="font-medium text-darktext">{assignment.donations?.food_name}</h3>
                          <p className="text-sm text-gray-600 mt-1">
                            {assignment.matches?.allocated_quantity} {assignment.donations?.unit}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            Pickup: {assignment.donations?.pickup_address}
                          </p>
                          <p className="text-xs text-gray-500">
                            Deliver to: {assignment.matches?.ngo_profiles?.organization_name}
                          </p>
                        </div>
                        <div className="flex flex-col gap-2">
                          <StatusBadge status={assignment.pickup_status} />
                          <StatusBadge status={assignment.delivery_status} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  )
}

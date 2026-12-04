import { Check, Package, HeartHandshake, Truck, ShieldCheck } from 'lucide-react'

interface RescueFlow2DProps {
  donationStatus?: string
  pickupStatus?: string
  deliveryStatus?: string
}

export function RescueFlow2D({ donationStatus, pickupStatus, deliveryStatus }: RescueFlow2DProps) {
  let currentStage = 1
  if (deliveryStatus === 'delivered' || donationStatus === 'completed') {
    currentStage = 4
  } else if (
    pickupStatus === 'picked_up' ||
    pickupStatus === 'accepted' ||
    pickupStatus === 'pickup_in_progress' ||
    deliveryStatus === 'delivery_in_progress' ||
    donationStatus === 'in_rescue'
  ) {
    currentStage = 3
  } else if (donationStatus === 'partially_allocated' || donationStatus === 'fully_allocated') {
    currentStage = 2
  }

  const stages = [
    { id: 1, label: 'Donor Listed', sub: 'Surplus ready', icon: Package },
    { id: 2, label: 'NGO Matched', sub: 'Allocation confirmed', icon: HeartHandshake },
    { id: 3, label: 'Volunteer Pickup', sub: 'In transit', icon: Truck },
    { id: 4, label: 'Verified Handover', sub: 'Impact recorded', icon: ShieldCheck },
  ]

  return (
    <div className="w-full py-3 px-2 bg-gradient-to-r from-mint/20 via-white to-mint/20 rounded-xl border border-fresh/10 animate-fade-in">
      <div className="relative flex items-center justify-between gap-2">
        {/* 2D Animated Connector Line */}
        <svg className="hidden sm:block absolute left-8 right-8 top-5 h-2 w-[calc(100%-4rem)] pointer-events-none" preserveAspectRatio="none">
          <line x1="0" y1="4" x2="100%" y2="4" stroke="#E5E7EB" strokeWidth="3" strokeLinecap="round" />
          <line
            x1="0"
            y1="4"
            x2={`${((currentStage - 1) / 3) * 100}%`}
            y2="4"
            stroke="#2E8B68"
            strokeWidth="3"
            strokeLinecap="round"
            className="transition-all duration-500"
          />
          {currentStage < 4 && (
            <line
              x1={`${((currentStage - 1) / 3) * 100}%`}
              y1="4"
              x2={`${(currentStage / 3) * 100}%`}
              y2="4"
              stroke="#2E8B68"
              strokeWidth="2.5"
              className="animate-dash-flow opacity-60"
            />
          )}
        </svg>

        {stages.map((stage) => {
          const Icon = stage.icon
          const done = currentStage > stage.id || (currentStage === 4 && stage.id === 4)
          const active = currentStage === stage.id && currentStage < 4
          return (
            <div key={stage.id} className="relative z-10 flex flex-col items-center text-center flex-1">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                  done
                    ? 'bg-fresh text-white shadow-sm'
                    : active
                    ? 'bg-amber text-white ring-4 ring-amber/20 animate-pulse'
                    : 'bg-white text-gray-400 border-2 border-gray-200'
                }`}
              >
                {done ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
              </div>
              <span className={`text-xs font-semibold mt-1.5 ${done || active ? 'text-darktext' : 'text-gray-400'}`}>
                {stage.label}
              </span>
              <span className="hidden md:block text-[11px] text-gray-400">{stage.sub}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

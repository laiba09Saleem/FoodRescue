import { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  trend?: {
    value: number
    isPositive: boolean
  }
  iconBgColor?: string
  iconColor?: string
  delayClass?: string
}

export function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  iconBgColor = 'bg-fresh/10',
  iconColor = 'text-fresh',
  delayClass = '',
}: StatCardProps) {
  return (
    <div className={`group relative overflow-hidden card-2d animate-fade-in ${delayClass}`}>
      {/* Subtle 2D decorative background circle */}
      <div className="pointer-events-none absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-mint/30 transition-transform duration-500 group-hover:scale-125" />
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-1 truncate">{title}</p>
          <p className="text-2xl sm:text-3xl font-bold font-heading text-darktext">{value}</p>
          {trend && (
            <p className={`text-xs mt-1.5 font-medium ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
              {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
            </p>
          )}
        </div>
        <div className={`p-3.5 rounded-2xl ${iconBgColor} transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>
      </div>
    </div>
  )
}

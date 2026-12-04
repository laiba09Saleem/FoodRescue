import React from 'react'

interface DashboardBanner2DProps {
  role: 'donor' | 'ngo' | 'volunteer' | 'admin'
  title: string
  subtitle: string
  badge?: React.ReactNode
  action?: React.ReactNode
}

export function DashboardBanner2D({ role, title, subtitle, badge, action }: DashboardBanner2DProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-forest via-forest to-fresh p-6 text-white shadow-md animate-fade-in">
      {/* 2D floating background blobs */}
      <div className="pointer-events-none absolute -top-10 -right-10 w-44 h-44 rounded-full bg-white/10 blur-xl" />
      <div className="pointer-events-none absolute -bottom-12 left-1/3 w-36 h-36 rounded-full bg-mint/10 blur-lg" />

      <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          {badge && <div className="flex flex-wrap items-center gap-2">{badge}</div>}
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-mint/90">{subtitle}</p>
          {action && <div className="pt-2">{action}</div>}
        </div>

        {/* 2D Animated SVG Illustration per role */}
        <div className="hidden sm:flex items-center justify-center flex-shrink-0">
          {role === 'donor' && (
            <svg width="160" height="110" viewBox="0 0 160 110" fill="none" className="animate-float-slow">
              {/* Warm plate & meal box */}
              <ellipse cx="80" cy="94" rx="58" ry="8" fill="#0B2723" fillOpacity="0.35" />
              <rect x="34" y="42" width="92" height="46" rx="12" fill="#DCEFE6" />
              <rect x="34" y="42" width="92" height="14" rx="7" fill="#FFFFFF" />
              <circle cx="80" cy="68" r="13" fill="#2E8B68" />
              <path d="M74 68l4 4 8-8" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              {/* Rising animated steam */}
              <path d="M62 34c0-6 6-6 6-12" stroke="#DCEFE6" strokeWidth="2.5" strokeLinecap="round" className="animate-steam" />
              <path d="M80 30c0-6 6-6 6-12" stroke="#E9A23B" strokeWidth="2.5" strokeLinecap="round" className="animate-steam" />
              <path d="M98 34c0-6 6-6 6-12" stroke="#DCEFE6" strokeWidth="2.5" strokeLinecap="round" className="animate-steam" />
            </svg>
          )}

          {role === 'ngo' && (
            <svg width="160" height="110" viewBox="0 0 160 110" fill="none" className="animate-float-slow">
              <ellipse cx="80" cy="96" rx="56" ry="7" fill="#0B2723" fillOpacity="0.35" />
              {/* 2D Community Hub */}
              <rect x="40" y="38" width="80" height="52" rx="10" fill="#DCEFE6" />
              <path d="M32 42L80 14L128 42H32Z" fill="#FFFFFF" />
              <rect x="68" y="60" width="24" height="30" rx="5" fill="#143C36" />
              {/* Floating heart badge */}
              <circle cx="122" cy="30" r="14" fill="#E9A23B" className="animate-pulse" />
              <path d="M122 36s-6-3.8-6-7.5a3.3 3.3 0 0 1 6-1.8 3.3 3.3 0 0 1 6 1.8c0 3.7-6 7.5-6 7.5z" fill="#FFFFFF" />
            </svg>
          )}

          {role === 'volunteer' && (
            <svg width="170" height="110" viewBox="0 0 170 110" fill="none">
              {/* Road */}
              <line x1="12" y1="92" x2="158" y2="92" stroke="#DCEFE6" strokeWidth="3" strokeLinecap="round" className="animate-dash-flow" />
              {/* Animated 2D Delivery Van */}
              <g className="animate-drive-2d">
                <rect x="34" y="40" width="68" height="38" rx="8" fill="#DCEFE6" />
                <path d="M102 48h20l12 14v16h-32V48z" fill="#FFFFFF" />
                <rect x="107" y="53" width="14" height="11" rx="2" fill="#2E8B68" fillOpacity="0.35" />
                <circle cx="56" cy="80" r="9" fill="#143C36" stroke="#FFFFFF" strokeWidth="3" />
                <circle cx="116" cy="80" r="9" fill="#143C36" stroke="#FFFFFF" strokeWidth="3" />
                <circle cx="68" cy="59" r="10" fill="#2E8B68" />
                <path d="M63 59l3.5 3.5 6.5-6.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              {/* Floating pin */}
              <circle cx="144" cy="28" r="8" fill="#E9A23B" className="animate-float-slow" />
            </svg>
          )}

          {role === 'admin' && (
            <svg width="160" height="110" viewBox="0 0 160 110" fill="none" className="animate-float-slow">
              {/* 2D Connected Network */}
              <line x1="80" y1="55" x2="34" y2="30" stroke="#DCEFE6" strokeWidth="2" className="animate-dash-flow" />
              <line x1="80" y1="55" x2="128" y2="30" stroke="#DCEFE6" strokeWidth="2" className="animate-dash-flow" />
              <line x1="80" y1="55" x2="80" y2="92" stroke="#DCEFE6" strokeWidth="2" className="animate-dash-flow" />
              <circle cx="80" cy="55" r="18" fill="#FFFFFF" />
              <circle cx="80" cy="55" r="11" fill="#2E8B68" />
              <circle cx="34" cy="30" r="11" fill="#E9A23B" />
              <circle cx="128" cy="30" r="11" fill="#DCEFE6" />
              <circle cx="80" cy="92" r="10" fill="#D96B61" />
            </svg>
          )}
        </div>
      </div>
    </div>
  )
}

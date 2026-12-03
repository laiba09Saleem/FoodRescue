import { useState } from 'react'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { LucideIcon } from 'lucide-react'

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
}

interface AppLayoutProps {
  navItems: NavItem[]
  roleName: string
  children: React.ReactNode
}

export function AppLayout({ navItems, roleName, children }: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-offwhite">
      <Sidebar
        navItems={navItems}
        roleName={roleName}
        onClose={() => setSidebarOpen(false)}
        mobileOpen={sidebarOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}

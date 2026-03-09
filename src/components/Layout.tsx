import { Outlet } from 'react-router-dom'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Home, Calendar, Users, MapPin, BarChart2, Settings, LayoutGrid, Shield } from 'lucide-react'

const navItems: { to: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; label: string; managerOnly?: boolean }[] = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/today', icon: Calendar, label: 'Today' },
  { to: '/weekly', icon: LayoutGrid, label: 'Weekly' },
  { to: '/customers', icon: Users, label: 'Customers' },
  { to: '/areas', icon: MapPin, label: 'Areas' },
  { to: '/reports', icon: BarChart2, label: 'Reports' },
  { to: '/manager', icon: Shield, label: 'Manager', managerOnly: true },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Layout() {
  const { isManager } = useAuth()
  const items = navItems.filter((item) => !('managerOnly' in item && item.managerOnly) || isManager)
  return (
    <div className="app">
      <main>
        <Outlet />
      </main>
      <nav className="bottom-nav">
        {items.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
            <Icon size={22} strokeWidth={2} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

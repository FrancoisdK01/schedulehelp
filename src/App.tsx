import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import TodayPlan from './pages/TodayPlan'
import WeeklyPlanner from './pages/WeeklyPlanner'
import SixWeekPlanner from './pages/SixWeekPlanner'
import CustomerList from './pages/CustomerList'
import CustomerDetail from './pages/CustomerDetail'
import Areas from './pages/Areas'
import Reports from './pages/Reports'
import ManagerOverview from './pages/ManagerOverview'
import Settings from './pages/Settings'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page">Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="today" element={<TodayPlan />} />
        <Route path="weekly" element={<WeeklyPlanner />} />
        <Route path="six-week" element={<SixWeekPlanner />} />
        <Route path="customers" element={<CustomerList />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="areas" element={<Areas />} />
        <Route path="reports" element={<Reports />} />
        <Route path="manager" element={<ManagerOverview />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

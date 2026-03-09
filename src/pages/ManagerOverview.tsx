import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

export default function ManagerOverview() {
  const { profile, isManager } = useAuth()
  const [repStats, setRepStats] = useState<unknown[]>([])

  useEffect(() => {
    if (!profile?.id || !isManager) return
    supabase
      .from('profiles')
      .select('id, full_name, daily_visit_target')
      .in('role', ['rep', 'manager'])
      .then(({ data }) => setRepStats(data ?? []))
  }, [profile?.id, isManager])

  if (!isManager) {
    return (
      <div className="page">
        <h1 className="page-title">Manager overview</h1>
        <p style={{ color: 'var(--text-muted)' }}>You need manager access to view this page.</p>
      </div>
    )
  }

  return (
    <div className="page">
      <h1 className="page-title">Manager overview</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
        View rep schedules, visit completion, and productivity metrics.
      </p>
      <div className="card">
        <div className="card-title">Team</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(repStats as { id: string; full_name: string | null; daily_visit_target: number }[]).map((r) => (
            <li key={r.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
              {r.full_name ?? r.id.slice(0, 8)} – Target: {r.daily_visit_target} visits/day
            </li>
          ))}
        </ul>
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: 0.875 }}>
        Full manager analytics coming soon. Use Reports for weekly summaries.
      </p>
    </div>
  )
}

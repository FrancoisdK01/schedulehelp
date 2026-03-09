import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import { fetchDailyPlan } from '../services/dailyPlans'
import { fetchVisitsForDate } from '../services/visits'
import { fetchSuccessStoriesForWeek } from '../services/successStories'
import { supabase } from '../lib/supabase'
import { Plus, BarChart2, ChevronRight } from 'lucide-react'
import { startOfWeek, endOfWeek } from 'date-fns'

export default function Dashboard() {
  const { profile } = useAuth()
  const [todayPlan, setTodayPlan] = useState<unknown>(null)
  const [todayVisits, setTodayVisits] = useState<unknown[]>([])
  const [overdueFollowUps, setOverdueFollowUps] = useState(0)
  const [successStories, setSuccessStories] = useState<unknown[]>([])
  const today = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => {
    if (!profile?.id) return
    fetchDailyPlan(today, profile.id).then(setTodayPlan).catch(console.error)
    fetchVisitsForDate(today, profile.id).then(setTodayVisits).catch(console.error)
    const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd')
    const weekEnd = format(endOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd')
    fetchSuccessStoriesForWeek(weekStart, weekEnd, profile.id).then(setSuccessStories).catch(console.error)
  }, [profile?.id, today])

  useEffect(() => {
    if (!profile?.id) return
    supabase
      .from('follow_ups')
      .select('id', { count: 'exact', head: true })
      .eq('rep_id', profile.id)
      .is('completed_at', null)
      .lt('due_date', today)
      .then(({ count }) => setOverdueFollowUps(count ?? 0))
  }, [profile?.id, today])

  const items = (todayPlan as { items?: unknown[] })?.items ?? []
  const completed = (todayVisits as { status?: string }[]).filter((v) => {
    const s = v.status
    return s === 'completed' || s === 'visited'
  }).length
  const target = profile?.daily_visit_target ?? 8

  return (
    <div className="page">
      <h1 className="page-title">Dashboard</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{format(new Date(), 'EEEE, MMMM d')}</p>

      {/* Today's progress */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">Today&apos;s progress</div>
        <div style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 4 }}>
          {completed} / {target} visits
        </div>
        <div
          style={{
            height: 8,
            background: 'var(--bg-elevated)',
            borderRadius: 4,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.min(100, (completed / target) * 100)}%`,
              height: '100%',
              background: 'var(--accent)',
              borderRadius: 4,
            }}
          />
        </div>
      </div>

      {/* Quick actions */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        <Link to="/today" className="btn btn-primary">
          <Plus size={18} /> Today&apos;s route
        </Link>
        <Link to="/reports" className="btn btn-ghost">
          <BarChart2 size={18} /> Weekly report
        </Link>
      </div>

      {/* Today's visits */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span className="card-title">Planned visits today</span>
          <Link to="/today" style={{ fontSize: '0.875rem', color: 'var(--accent)' }}>
            View all <ChevronRight size={14} style={{ verticalAlign: 'middle' }} />
          </Link>
        </div>
        {items.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No visits planned. Add some in Today.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {(items as { customer?: { name?: string }; is_backup?: boolean }[]).slice(0, 5).map((item: { customer?: { name?: string }; is_backup?: boolean }) => (
              <li key={Math.random()} style={{ padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                {item.customer?.name ?? 'Unknown'} {item.is_backup && <span className="badge badge-warning">Backup</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Overdue follow-ups */}
      {overdueFollowUps > 0 && (
        <div className="card" style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.2)' }}>
          <div className="card-title">Overdue follow-ups</div>
          <p style={{ margin: 0 }}>{overdueFollowUps} need attention</p>
          <Link to="/today" className="btn btn-ghost" style={{ marginTop: 8, color: 'var(--danger)' }}>
            Review
          </Link>
        </div>
      )}

      {/* This week's successes */}
      {successStories.length > 0 && (
        <div className="card">
          <div className="card-title">This week&apos;s successes</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {(successStories as { content?: string; story_date?: string }[]).slice(0, 3).map((s) => (
              <li key={(s as { id?: string }).id ?? Math.random()} style={{ padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                {(s as { content?: string }).content}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

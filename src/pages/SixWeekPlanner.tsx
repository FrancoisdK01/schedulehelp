import { useEffect, useState } from 'react'
import { format, addWeeks, addDays, startOfWeek } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import { fetchAreas } from '../services/areas'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function SixWeekPlanner() {
  useAuth()
  const [startDate, setStartDate] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([])
  const [selectedAreas, setSelectedAreas] = useState<string[]>([])

  useEffect(() => {
    fetchAreas().then(setAreas)
  }, [])

  const weeks = Array.from({ length: 6 }, (_, i) => addWeeks(startDate, i))

  return (
    <div className="page">
      <h1 className="page-title">6-week planner</h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button className="btn btn-ghost" onClick={() => setStartDate(addWeeks(startDate, -6))}>
          <ChevronLeft size={20} />
        </button>
        <span style={{ fontWeight: 600, flex: 1, textAlign: 'center' }}>
          {format(weeks[0], 'MMM d')} – {format(addDays(weeks[5], 4), 'MMM d')}
        </span>
        <button className="btn btn-ghost" onClick={() => setStartDate(addWeeks(startDate, 6))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-title">Areas</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {areas.map((a) => (
            <button
              key={a.id}
              className={`badge ${selectedAreas.includes(a.id) ? 'badge-primary' : ''}`}
              style={{ background: selectedAreas.includes(a.id) ? undefined : 'var(--bg-elevated)' }}
              onClick={() =>
                setSelectedAreas((prev) =>
                  prev.includes(a.id) ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                )
              }
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: 0.875 }}>
        The 6-week planner rotates customers by recency and priority. Use the Weekly planner to assign specific
        days. Build your daily plans from the Today screen.
      </p>
    </div>
  )
}

import { useEffect, useState, useRef } from 'react'
import { format, addDays, startOfWeek } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import { fetchAreas } from '../services/areas'
import { searchCustomers } from '../services/customers'
import { getSuggestedCustomers } from '../services/scheduler'
import { upsertDailyPlan, addPlanItem, removePlanItem, fetchDailyPlan } from '../services/dailyPlans'
import type { Customer } from '../types/database'
import { customerDisplayName } from '../utils/customer'
import { ChevronLeft, ChevronRight, Plus, X, HelpCircle, Search } from 'lucide-react'

export default function WeeklyPlanner() {
  const { profile } = useAuth()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([])
  const [selectedAreas, setSelectedAreas] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<Record<string, Customer[]>>({})
  const [plans, setPlans] = useState<Record<string, { id: string; items: unknown[] }>>({})
  const [showSuggestionsHelp, setShowSuggestionsHelp] = useState(false)
  const [searchByDay, setSearchByDay] = useState<Record<string, string>>({})
  const [searchResults, setSearchResults] = useState<Record<string, Customer[]>>({})
  const [searching, setSearching] = useState<Record<string, boolean>>({})

  useEffect(() => {
    fetchAreas().then(setAreas)
  }, [])

  useEffect(() => {
    if (!profile?.id || selectedAreas.length === 0) return
    const areaIds = selectedAreas
    const days = [0, 1, 2, 3, 4].map((i) => addDays(weekStart, i))
    Promise.all(
      days.map((d, i) => {
        const dateStr = format(d, 'yyyy-MM-dd')
        const plan = plans[dateStr]
        const excludeIds = ((plan?.items ?? []) as { customer_id?: string }[])
          .map((it) => it.customer_id)
          .filter((id): id is string => !!id)
        return getSuggestedCustomers(areaIds, profile.id, 8, excludeIds)
      })
    ).then((results) => {
      const map: Record<string, Customer[]> = {}
      days.forEach((d, i) => { map[format(d, 'yyyy-MM-dd')] = results[i] })
      setSuggestions(map)
    })
  }, [profile?.id, selectedAreas, weekStart, plans])

  useEffect(() => {
    if (!profile?.id) return
    const days = [0, 1, 2, 3, 4].map((i) => addDays(weekStart, i))
    Promise.all(days.map((day) => fetchDailyPlan(format(day, 'yyyy-MM-dd'), profile.id))).then((results) => {
      const map: Record<string, { id: string; items: unknown[] }> = {}
      results.forEach((p, i) => {
        if (p) map[format(days[i], 'yyyy-MM-dd')] = { id: p.id, items: p.items ?? [] }
      })
      setPlans(map)
    })
  }, [profile?.id, weekStart])

  async function handleAddToDay(dateStr: string, customer: Customer) {
    if (!profile?.id) return
    let plan = plans[dateStr]
    if (!plan) {
      const p = await upsertDailyPlan(dateStr, profile.id)
      plan = { id: p.id, items: [] }
      setPlans((prev) => ({ ...prev, [dateStr]: plan! }))
    }
    const newItem = await addPlanItem(plan.id, customer.id)
    setPlans((prev) => ({
      ...prev,
      [dateStr]: {
        ...prev[dateStr]!,
        items: [
          ...(prev[dateStr]?.items ?? []),
          { id: newItem.id, customer_id: customer.id, customer: { name: customer.name } },
        ],
      },
    }))
  }

  async function handleRemoveFromDay(dateStr: string, itemId: string) {
    await removePlanItem(itemId)
    setPlans((prev) => ({
      ...prev,
      [dateStr]: {
        ...prev[dateStr]!,
        items: (prev[dateStr]?.items ?? []).filter(
          (it) => (it as { id?: string }).id !== itemId
        ),
      },
    }))
  }

  const searchTimeoutRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  async function handleSearch(dateStr: string, q: string) {
    setSearchByDay((prev) => ({ ...prev, [dateStr]: q }))
    if (!q || q.trim().length < 2) {
      setSearchResults((prev) => ({ ...prev, [dateStr]: [] }))
      return
    }
    if (searchTimeoutRef.current[dateStr]) clearTimeout(searchTimeoutRef.current[dateStr])
    searchTimeoutRef.current[dateStr] = setTimeout(async () => {
      setSearching((prev) => ({ ...prev, [dateStr]: true }))
      const plan = plans[dateStr]
      const excludeIds = ((plan?.items ?? []) as { customer_id?: string }[])
        .map((it) => it.customer_id)
        .filter((id): id is string => !!id)
      const results = await searchCustomers(q, {
        areaIds: selectedAreas.length > 0 ? selectedAreas : undefined,
        repId: profile?.role === 'admin' || profile?.role === 'manager' ? undefined : profile?.id ?? null,
        excludeIds,
        limit: 15,
      })
      setSearchResults((prev) => ({ ...prev, [dateStr]: results }))
      setSearching((prev) => ({ ...prev, [dateStr]: false }))
    }, 300)
  }

  const days = [0, 1, 2, 3, 4].map((i) => addDays(weekStart, i))

  return (
    <div className="page">
      <h1 className="page-title">Weekly planner</h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button className="btn btn-ghost" onClick={() => setWeekStart(addDays(weekStart, -7))}>
          <ChevronLeft size={20} />
        </button>
        <span style={{ fontWeight: 600 }}>{format(weekStart, 'MMM d')} – {format(addDays(weekStart, 4), 'MMM d')}</span>
        <button className="btn btn-ghost" onClick={() => setWeekStart(addDays(weekStart, 7))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>Select areas for this week</div>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '4px 12px', fontSize: '0.875rem' }}
            onClick={() => setShowSuggestionsHelp(true)}
          >
            <HelpCircle size={18} /> How do suggestions work?
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {areas.map((a) => (
            <button
              key={a.id}
              className={`badge ${selectedAreas.includes(a.id) ? 'badge-primary' : 'badge'}`}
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd')
          const daySuggestions = suggestions[dateStr] ?? []
          const dayPlan = plans[dateStr]
          const searchQ = searchByDay[dateStr] ?? ''
          const daySearchResults = searchResults[dateStr] ?? []
          const isSearching = searching[dateStr]
          const showSearchResults = searchQ.trim().length >= 2
          const addableList = showSearchResults ? daySearchResults : daySuggestions.slice(0, 8)
          return (
            <div key={dateStr} className="card">
              <div style={{ fontWeight: 600, marginBottom: 12 }}>{format(day, 'EEEE, MMM d')}</div>
              <div className="card-title">Planned</div>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 12px 0' }}>
                {((dayPlan?.items ?? []) as { id?: string; customer_id?: string; customer?: { name?: string } }[]).map((item) => (
                  <li
                    key={item.id ?? item.customer_id ?? Math.random()}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}
                  >
                    <span style={{ flex: 1 }}>• {(item as { customer?: { name?: string } }).customer?.name ?? 'Customer'}</span>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '4px 8px', minHeight: 32 }}
                      onClick={() => item.id && handleRemoveFromDay(dateStr, item.id)}
                      title="Remove from plan"
                      aria-label="Remove from plan"
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="card-title">Suggestions</div>
              <div style={{ marginBottom: 8 }}>
                <div style={{ position: 'relative' }}>
                  <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="search"
                    className="input"
                    placeholder="Search customers to add (works with or without areas)..."
                    value={searchQ}
                    onChange={(e) => handleSearch(dateStr, e.target.value)}
                    style={{ paddingLeft: 36 }}
                  />
                </div>
              </div>
              {!showSearchResults && addableList.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  {selectedAreas.length ? 'Type 2+ characters above to search, or use ranked suggestions.' : 'Type 2+ characters above to search all customers.'}
                </p>
              ) : isSearching ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Searching...</p>
              ) : addableList.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  {showSearchResults ? 'No customers found. Try a different search.' : 'No customers in selected areas.'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {addableList.map((c) => {
                    const label = customerDisplayName(c)
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="btn btn-ghost"
                        style={{
                          fontSize: '1.0625rem',
                          textAlign: 'left',
                          justifyContent: 'flex-start',
                          padding: '12px 16px',
                          minHeight: 48,
                          width: '100%',
                        }}
                        onClick={() => handleAddToDay(dateStr, c)}
                        title={label}
                      >
                        <Plus size={16} aria-hidden />
                        <span style={{ color: 'inherit' }}>{String(label || 'Unnamed')}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {showSuggestionsHelp && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setShowSuggestionsHelp(false)}
        >
          <div
            className="card"
            style={{
              maxWidth: 420,
              maxHeight: '85vh',
              overflow: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>How do suggestions work?</h3>
              <button type="button" className="btn btn-ghost" onClick={() => setShowSuggestionsHelp(false)} aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontSize: '0.9375rem', lineHeight: 1.6 }}>
              <p style={{ margin: 0 }}>
                Suggestions are customers pulled from your selected areas, ranked by how important it is to visit them.
              </p>
              <div>
                <strong style={{ display: 'block', marginBottom: 8 }}>Who appears</strong>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  <li>Customers in the areas you picked above</li>
                  <li>Active status only</li>
                  <li>Assigned to you, or unassigned</li>
                </ul>
              </div>
              <div>
                <strong style={{ display: 'block', marginBottom: 8 }}>How they’re ranked</strong>
                <p style={{ margin: '0 0 8px 0' }}>Higher score = higher in the list:</p>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  <li><strong>Days since last visit</strong> – longer since last visit → higher</li>
                  <li><strong>Never visited</strong> – fixed boost so they rank higher</li>
                  <li><strong>Active status</strong> – extra points if active</li>
                  <li><strong>Priority tier</strong> – 1–5, 5 = most visits → higher</li>
                  <li><strong>Overdue follow-up</strong> – extra points if past due</li>
                  <li><strong>New/prospect</strong> – extra points for prospects</li>
                </ul>
              </div>
              <p style={{ margin: 0 }}>
                Planned customers are hidden from suggestions. Up to 8 suggestions are shown per day.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

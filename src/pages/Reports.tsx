import { useEffect, useState } from 'react'
import { format, parseISO, startOfWeek, endOfWeek } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { deleteVisit } from '../services/visits'
import { Trash2, Check } from 'lucide-react'

export default function Reports() {
  const { profile } = useAuth()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [visits, setVisits] = useState<unknown[]>([])
  const [successStories, setSuccessStories] = useState<unknown[]>([])
  const [retailObs, setRetailObs] = useState<unknown[]>([])
  const [tasks, setTasks] = useState<unknown[]>([])
  const [conversations, setConversations] = useState<unknown[]>([])

  useEffect(() => {
    if (!profile?.id) return
    const start = format(weekStart, 'yyyy-MM-dd')
    const end = format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'yyyy-MM-dd')
    supabase.from('visits').select('*, customer:customers(name)').eq('rep_id', profile.id).gte('visit_date', start).lte('visit_date', end).order('visit_date').then(({ data }) => setVisits(data ?? []))
    supabase.from('success_stories').select('*').eq('rep_id', profile.id).gte('story_date', start).lte('story_date', end).then(({ data }) => setSuccessStories(data ?? []))
    supabase.from('retail_observations').select('*').eq('rep_id', profile.id).gte('observation_date', start).lte('observation_date', end).then(({ data }) => setRetailObs(data ?? []))
    supabase.from('custom_tasks').select('*, daily_plan_items(customer:customers(name))').eq('rep_id', profile.id).gte('task_date', start).lte('task_date', end).order('task_date', { ascending: true }).then(({ data }) => setTasks(data ?? []))
    supabase.from('conversation_items').select('*, daily_plan_items(customer:customers(name)), contact:customer_contacts(name, role)').eq('rep_id', profile.id).gte('task_date', start).lte('task_date', end).order('task_date', { ascending: true }).then(({ data }) => setConversations(data ?? []))
  }, [profile?.id, weekStart])

  const completed = (visits as { status?: string }[]).filter((v) => {
    const s = v.status
    return s === 'completed' || s === 'visited'
  }).length

  async function handleDeleteVisit(id: string) {
    await deleteVisit(id)
    setVisits((prev) => (prev as { id?: string }[]).filter((v) => v.id !== id))
  }

  function copyReport() {
    const lines = [
      `Weekly Report - ${format(weekStart, 'MMM d')} - ${format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'MMM d')}`,
      '',
      `Visits completed: ${completed}`,
      '',
      '--- Visits ---',
      ...(visits as { visit_date?: string; status?: string; customer?: { name?: string } }[]).map((v) => `- ${v.customer?.name ?? 'N/A'} (${v.visit_date}) - ${v.status}`),
      '',
      '--- Tasks ---',
      ...(tasks as { task_date?: string; title?: string; notes?: string; completed?: boolean; daily_plan_items?: { customer?: { name?: string } } }[]).map((t) => {
        const cust = (t.daily_plan_items as { customer?: { name?: string } })?.customer?.name ?? ''
        const pref = cust ? `[${cust}] ` : ''
        const mark = t.completed ? '✓ ' : ''
        const notes = t.notes ? ` — ${t.notes}` : ''
        return `- ${mark}${pref}${t.title}${notes} (${t.task_date})`
      }),
      '',
      '--- Conversations ---',
      ...(conversations as { task_date?: string; content?: string; daily_plan_items?: { customer?: { name?: string } }; contact?: { name?: string; role?: string } }[]).map((c) => {
        const cust = (c.daily_plan_items as { customer?: { name?: string } })?.customer?.name ?? ''
        const contact = c.contact ? [c.contact.name, c.contact.role].filter(Boolean).join(' – ') : 'General'
        return `- [${cust}] ${contact}: ${c.content} (${c.task_date})`
      }),
      '',
      '--- Success stories ---',
      ...(successStories as { content?: string; story_date?: string }[]).map((s) => `- ${s.content}${s.story_date ? ` (${format(parseISO(s.story_date), 'EEE MMM d')})` : ''}`),
      '',
      '--- Retail observations ---',
      ...(retailObs as { store_name?: string; notes?: string }[]).map((r) => `- ${r.store_name}: ${r.notes ?? ''}`),
    ]
    navigator.clipboard.writeText(lines.join('\n'))
  }

  return (
    <div className="page">
      <h1 className="page-title">Weekly report</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
        {format(weekStart, 'MMM d')} – {format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'MMM d')}
      </p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button className="btn btn-ghost" onClick={() => setWeekStart((d) => new Date(d.getTime() - 7 * 24 * 60 * 60 * 1000))}>
          ← Previous week
        </button>
        <button className="btn btn-ghost" onClick={() => setWeekStart((d) => new Date(d.getTime() + 7 * 24 * 60 * 60 * 1000))}>
          Next week →
        </button>
      </div>
      <div className="card">
        <div className="card-title">Summary</div>
        <p>Completed visits: {completed}</p>
      </div>
      <div className="card">
        <div className="card-title">Visits</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(visits as { id?: string; customer?: { name?: string }; visit_date?: string; status?: string }[]).map((v, i) => (
            <li key={v.id ?? i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
              <span style={{ flex: 1 }}>{(v.customer as { name?: string })?.name} – {v.visit_date} – {v.status}</span>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '4px 8px', minHeight: 32, color: 'var(--danger)' }}
                onClick={() => v.id && handleDeleteVisit(v.id)}
                title="Delete visit"
                aria-label="Delete visit"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        <div className="card-title">Tasks</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(tasks as { id?: string; task_date?: string; title?: string; notes?: string; completed?: boolean; daily_plan_items?: { customer?: { name?: string } } }[]).map((t, i) => {
            const cust = (t.daily_plan_items as { customer?: { name?: string } })?.customer?.name ?? ''
            return (
              <li key={t.id ?? i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                {t.completed && <Check size={16} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />}
                <div style={{ flex: 1 }}>
                  <span style={{ textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? 'var(--text-muted)' : undefined }}>
                    {cust && <span style={{ color: 'var(--text-muted)' }}>{cust} – </span>}
                    {t.title}
                  </span>
                  {t.notes && <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: 4 }}>{t.notes}</div>}
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t.task_date}</div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="card">
        <div className="card-title">Conversations</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(conversations as { id?: string; task_date?: string; content?: string; daily_plan_items?: { customer?: { name?: string } }; contact?: { name?: string; role?: string } }[]).map((c, i) => {
            const cust = (c.daily_plan_items as { customer?: { name?: string } })?.customer?.name ?? ''
            const contact = c.contact ? [c.contact.name, c.contact.role].filter(Boolean).join(' – ') : 'General'
            return (
              <li key={c.id ?? i} style={{ padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{cust}{cust && ' – '}{contact}</span>
                <div style={{ marginTop: 4 }}>{c.content}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.task_date}</div>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="card">
        <div className="card-title">Success stories</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(successStories as { content?: string; story_date?: string }[]).map((s, i) => (
            <li key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
              <div>{s.content}</div>
              {s.story_date && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{format(parseISO(s.story_date), 'EEE MMM d')}</div>}
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        <div className="card-title">Retail observations</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(retailObs as { store_name?: string; store_type?: string; notes?: string }[]).map((r, i) => (
            <li key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
              {r.store_name} ({r.store_type}): {r.notes ?? '-'}
            </li>
          ))}
        </ul>
      </div>
      <button className="btn btn-primary" style={{ width: '100%', marginTop: 16 }} onClick={copyReport}>
        Copy report to clipboard
      </button>
    </div>
  )
}

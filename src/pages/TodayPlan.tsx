import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import {
  fetchDailyPlan,
  upsertDailyPlan,
  addPlanItem,
  removePlanItem,
  swapPlanItem,
} from '../services/dailyPlans'
import { createVisit, updateVisit, fetchVisitsForDate } from '../services/visits'
import { fetchCustomTasks, createCustomTask, updateCustomTask, deleteCustomTask } from '../services/tasks'
import { fetchConversationItems, createConversationItem, deleteConversationItem } from '../services/conversations'
import { createSuccessStory } from '../services/successStories'
import { createRetailObservation } from '../services/retailObservations'
import { fetchAreas } from '../services/areas'
import { fetchCustomersByArea, upsertCustomerContact } from '../services/customers'
import { getBackupCustomers } from '../services/scheduler'
import { customerDisplayName } from '../utils/customer'
import type { DailyPlanItemWithCustomer, CustomTask, ConversationItem } from '../types/database'
import type { VisitStatus } from '../types/database'
import {
  Copy,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Plus,
  Trash2,
  Check,
  Pencil,
  UserPlus,
  MessageCircle,
} from 'lucide-react'
import clsx from 'clsx'

const VISIT_STATUSES: { value: VisitStatus; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'visited', label: 'Visited' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'no_one_available', label: 'No one' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'completed', label: 'Completed' },
]

export default function TodayPlan() {
  const { profile, updateProfile } = useAuth()
  const today = format(new Date(), 'yyyy-MM-dd')
  const [plan, setPlan] = useState<{ id: string; items: DailyPlanItemWithCustomer[] } | null>(null)
  const [visits, setVisits] = useState<Record<string, unknown>>({})
  const [tasks, setTasks] = useState<CustomTask[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [successStory, setSuccessStory] = useState('')
  const [showAddVisit, setShowAddVisit] = useState(false)
  const [showRetailObs, setShowRetailObs] = useState(false)
  const [backups, setBackups] = useState<Record<string, unknown[]>>({})
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editingTaskTitle, setEditingTaskTitle] = useState('')
  const [addTaskForPlanItemId, setAddTaskForPlanItemId] = useState<string | null>(null)
  const [addContactFor, setAddContactFor] = useState<{ customerId: string; customerName: string; dailyPlanItemId: string; fromConversation?: boolean } | null>(null)
  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [addConversationPlanItemId, setAddConversationPlanItemId] = useState<string | null>(null)
  const [addConversationContactId, setAddConversationContactId] = useState<string | null>(null)
  const [addConversationContent, setAddConversationContent] = useState('')

  useEffect(() => {
    if (!profile?.id) return
    loadPlan()
    loadVisits()
    loadTasks()
    loadConversations()
  }, [profile?.id, today])

  async function loadPlan() {
    if (!profile?.id) return
    const p = await fetchDailyPlan(today, profile.id)
    setPlan(p ? { id: p.id, items: p.items ?? [] } : null)
    if (p?.items) {
      for (const item of p.items) {
        const areaId = (item.customer as { area_id?: string })?.area_id
        if (areaId && !backups[areaId]) {
          const b = await getBackupCustomers(areaId, profile.id, [item.customer_id], 4)
          setBackups((prev) => ({ ...prev, [areaId]: b }))
        }
      }
    }
  }

  async function loadVisits() {
    if (!profile?.id) return
    const v = await fetchVisitsForDate(today, profile.id)
    const map: Record<string, unknown> = {}
    for (const visit of v) {
      const key = (visit as { daily_plan_item_id?: string }).daily_plan_item_id ?? (visit as { customer_id?: string }).customer_id
      map[key as string] = visit
    }
    setVisits(map)
  }

  async function loadTasks() {
    if (!profile?.id) return
    const t = await fetchCustomTasks(today, profile.id)
    setTasks(t)
  }

  async function loadConversations() {
    if (!profile?.id) return
    const c = await fetchConversationItems(today, profile.id)
    setConversations(c)
  }

  async function ensurePlan() {
    if (!profile?.id) return null
    if (plan?.id) return plan.id
    const p = await upsertDailyPlan(today, profile.id)
    setPlan({ id: p.id, items: [] })
    return p.id
  }

  async function handleAddVisit(customerId: string, dailyPlanItemId?: string) {
    if (!profile?.id) return
    if (dailyPlanItemId) {
      await createVisit(customerId, profile.id, today, { dailyPlanItemId, status: 'planned' })
      await loadPlan()
      await loadVisits()
    } else {
      const planId = await ensurePlan()
      if (!planId) return
      await addPlanItem(planId, customerId)
      await loadPlan()
    }
    setShowAddVisit(false)
  }

  async function handleRemoveItem(itemId: string) {
    await removePlanItem(itemId)
    await loadPlan()
  }

  async function handleSwap(itemId: string, newCustomerId: string) {
    await swapPlanItem(itemId, newCustomerId)
    await loadPlan()
  }

  async function handleStatusChange(itemId: string, customerId: string, status: VisitStatus) {
    if (!profile?.id) return
    let visit = Object.values(visits).find(
      (v) =>
        (v as { daily_plan_item_id?: string }).daily_plan_item_id === itemId ||
        (v as { customer_id?: string }).customer_id === customerId
    ) as { id?: string } | undefined
    if (!visit?.id) {
      const created = await createVisit(customerId, profile.id, today, {
        dailyPlanItemId: itemId,
        status,
      })
      visit = created
    } else {
      await updateVisit(visit.id, { status })
    }
    await loadVisits()
  }

  async function handleAddTask(dailyPlanItemId: string | null) {
    if (!profile?.id) return
    const forPlan = dailyPlanItemId ? tasks.filter((t) => t.daily_plan_item_id === dailyPlanItemId).length : tasks.filter((t) => !t.daily_plan_item_id).length
    const payload = {
      rep_id: profile.id,
      task_date: today,
      title: 'New task',
      task_type: 'other' as const,
      sort_order: forPlan,
    }
    try {
      await createCustomTask(
        dailyPlanItemId ? { ...payload, daily_plan_item_id: dailyPlanItemId } : payload
      )
    } catch {
      await createCustomTask(payload)
    }
    await loadTasks()
  }

  async function handleToggleTask(id: string, completed: boolean) {
    await updateCustomTask(id, {
      completed,
      completed_at: completed ? new Date().toISOString() : null,
    })
    await loadTasks()
  }

  function startEditTask(task: CustomTask) {
    setEditingTaskId(task.id)
    setEditingTaskTitle(task.title)
  }

  async function saveEditTask() {
    if (!editingTaskId || !editingTaskTitle.trim()) {
      setEditingTaskId(null)
      return
    }
    await updateCustomTask(editingTaskId, { title: editingTaskTitle.trim() })
    setEditingTaskId(null)
    setEditingTaskTitle('')
    await loadTasks()
  }

  async function handleDeleteTask(id: string) {
    await deleteCustomTask(id)
    await loadTasks()
  }

  async function handleAddConversation() {
    if (!profile?.id || !addConversationPlanItemId) return
    if (addConversationContactId === '__add__') {
      const item = items.find((i) => i.id === addConversationPlanItemId)
      if (item) setAddContactFor({ customerId: item.customer_id, customerName: customerDisplayName(item.customer ?? {}), dailyPlanItemId: addConversationPlanItemId, fromConversation: true })
      return
    }
    if (!addConversationContent.trim()) return
    const forPlan = conversations.filter((c) => c.daily_plan_item_id === addConversationPlanItemId).length
    await createConversationItem({
      rep_id: profile.id,
      task_date: today,
      daily_plan_item_id: addConversationPlanItemId,
      customer_contact_id: addConversationContactId === '_general' ? null : addConversationContactId,
      content: addConversationContent.trim(),
      sort_order: forPlan,
    })
    setAddConversationContent('')
    await loadConversations()
  }

  async function handleDeleteConversation(id: string) {
    await deleteConversationItem(id)
    await loadConversations()
  }

  async function handleSaveSuccessStory() {
    if (!profile?.id || !successStory.trim()) return
    await createSuccessStory(profile.id, today, successStory.trim())
    setSuccessStory('')
    await loadTasks()
  }

  async function handleRetailObs(storeName: string, storeType: string, notes: string) {
    if (!profile?.id) return
    await createRetailObservation(profile.id, today, storeName, storeType, notes)
    setShowRetailObs(false)
  }

  function copyAddress(addr: string) {
    navigator.clipboard.writeText(addr)
  }

  const items = plan?.items ?? []
  const completedCount = Object.values(visits).filter((v) => {
    const s = (v as { status?: string }).status
    return s === 'completed' || s === 'visited'
  }).length
  const target = profile?.daily_visit_target ?? 8
  const [editingTarget, setEditingTarget] = useState(false)
  const [targetInput, setTargetInput] = useState(String(target))

  useEffect(() => {
    setTargetInput(String(profile?.daily_visit_target ?? 8))
  }, [profile?.daily_visit_target])

  async function handleSaveTarget() {
    const n = Math.max(1, Math.min(99, Math.round(Number(targetInput) || 8)))
    await updateProfile({ daily_visit_target: n })
    setTargetInput(String(n))
    setEditingTarget(false)
  }

  return (
    <div className="page">
      <h1 className="page-title">Today&apos;s route</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>{format(new Date(), 'EEEE, MMM d')}</p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 20 }}>
        {editingTarget ? (
          <span className="badge badge-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {completedCount} /
            <input
              type="number"
              min={1}
              max={99}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSaveTarget(); if (e.key === 'Escape') { setTargetInput(String(target)); setEditingTarget(false) } }}
              onClick={(e) => e.stopPropagation()}
              style={{ width: 40, padding: '2px 6px', fontSize: '0.875rem', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 4, color: 'inherit' }}
              autoFocus
            />
            <button type="button" className="btn btn-ghost" style={{ padding: '2px 6px', minHeight: 24 }} onClick={handleSaveTarget}>✓</button>
          </span>
        ) : (
          <span
            className="badge badge-primary"
            style={{ cursor: 'pointer' }}
            onClick={() => setEditingTarget(true)}
            title="Click to change target"
          >
            {completedCount} / {target} visits
          </span>
        )}
        <button className="btn btn-primary" onClick={() => setShowAddVisit(true)}>
          <Plus size={18} /> Add visit
        </button>
        <button className="btn btn-ghost" onClick={() => setShowRetailObs(true)}>
          Retail obs
        </button>
      </div>

      {/* Visit cards */}
      {items.length === 0 && !showAddVisit ? (
        <div className="card">
          <p style={{ color: 'var(--text-muted)' }}>No visits planned. Add visits from the scheduler or add ad-hoc below.</p>
          <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => setShowAddVisit(true)}>
            Add first visit
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {items.map((item) => {
            const cust = item.customer as { id: string; name: string; address_navigation?: string; address?: string; area?: { name?: string }; contacts?: { id?: string; name?: string | null; role?: string | null; cell_number?: string | null }[]; is_backup?: boolean } | undefined
            const visit = (visits[item.id] ?? visits[item.customer_id] ?? (cust?.id ? visits[cust.id] : undefined)) as { id?: string; status?: VisitStatus; is_productive?: boolean } | undefined
            const isExpanded = expandedId === item.id
            const areaId = (cust as { area_id?: string })?.area_id
            const itemBackups = cust?.id && areaId ? (backups[areaId] ?? []) as { id: string; name: string }[] : []
            const addr = cust?.address_navigation ?? cust?.address ?? ''

            return (
              <div key={item.id} className="card">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', cursor: 'pointer' }}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>
                      {cust?.name ?? 'Unknown'}
                      {item.is_backup && <span className="badge badge-warning" style={{ marginLeft: 8 }}>Backup</span>}
                    </div>
                    {cust?.area?.name && <span style={{ display: 'block', fontSize: '1rem', color: 'var(--text-muted)' }}>{cust.area.name}</span>}
                    {(cust?.contacts?.length ?? 0) > 0 && (
                      <div style={{ marginTop: 6, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                        {(cust.contacts ?? []).map((c, i) => (
                          <div key={c.id ?? `c-${i}`} style={{ marginBottom: 2 }}>
                            {[c.name?.trim(), c.role?.trim()].filter(Boolean).join(' – ') || 'Contact'}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                </div>
                {addr && (
                  <button
                    className="btn btn-ghost"
                    style={{ padding: '6px 12px', fontSize: '1rem', marginTop: 8 }}
                    onClick={(e) => { e.stopPropagation(); copyAddress(addr) }}
                  >
                    <Copy size={14} /> Copy address
                  </button>
                )}
                {isExpanded && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--bg-elevated)' }}>
                    <div className="card-title">Status</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                      {VISIT_STATUSES.map((s) => (
                        <button
                          key={s.value}
                          className={clsx('badge', visit?.status === s.value && 'badge-primary')}
                          style={{ cursor: 'pointer' }}
                          onClick={() => handleStatusChange(item.id, item.customer_id, s.value)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    {itemBackups.length > 0 && (
                      <>
                        <div className="card-title">Swap with backup</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                          {itemBackups.map((b) => (
                            <button
                              key={b.id}
                              className="btn btn-ghost"
                              style={{ fontSize: '1rem' }}
                              onClick={() => handleSwap(item.id, b.id)}
                            >
                              <RefreshCw size={12} /> {customerDisplayName(b)}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ marginBottom: 12 }}
                      onClick={(e) => { e.stopPropagation(); setAddContactFor({ customerId: item.customer_id, customerName: customerDisplayName(cust ?? {}), dailyPlanItemId: item.id }) }}
                    >
                      <UserPlus size={16} /> Add contact person
                    </button>
                    <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => handleRemoveItem(item.id)}>
                      <Trash2 size={14} /> Remove from plan
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Tasks by visit + General */}
      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-title">Add task</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <select
            className="input"
            value={addTaskForPlanItemId ?? ''}
            onChange={(e) => setAddTaskForPlanItemId(e.target.value ? e.target.value : null)}
            style={{ flex: 1, minWidth: 160 }}
          >
            <option value="">General (unassigned)</option>
            {items.map((it) => {
              const c = it.customer as { name?: string }
              return (
                <option key={it.id} value={it.id}>
                  {customerDisplayName(c ?? {})}
                </option>
              )
            })}
          </select>
          <button className="btn btn-primary" onClick={() => handleAddTask(addTaskForPlanItemId ?? null)} style={{ flexShrink: 0 }}>
            <Plus size={16} /> Add task
          </button>
        </div>
        {items.map((item) => {
          const cust = item.customer as { name?: string }
          const itemTasks = tasks.filter((t) => t.daily_plan_item_id === item.id)
          if (itemTasks.length === 0) return null
          return (
            <div key={item.id} style={{ marginBottom: 16 }}>
              <div className="card-title" style={{ marginBottom: 8 }}>{customerDisplayName(cust ?? {})}</div>
              {itemTasks.map((t) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                  <button onClick={() => handleToggleTask(t.id, !t.completed)} style={{ flexShrink: 0, marginTop: 2 }} title={t.completed ? 'Mark incomplete' : 'Mark complete'}>
                    {t.completed ? <Check size={20} color="var(--success)" /> : <div style={{ width: 20, height: 20, border: '2px solid var(--text-muted)', borderRadius: 4 }} />}
                  </button>
                  {editingTaskId === t.id ? (
                    <div style={{ flex: 1, display: 'flex', gap: 8 }}>
                      <input className="input" value={editingTaskTitle} onChange={(e) => setEditingTaskTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveEditTask(); if (e.key === 'Escape') { setEditingTaskId(null); setEditingTaskTitle('') } }} style={{ flex: 1 }} autoFocus />
                      <button type="button" className="btn btn-primary" style={{ padding: '8px 12px' }} onClick={saveEditTask}>Save</button>
                    </div>
                  ) : (
                    <>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? 'var(--text-muted)' : undefined, cursor: 'pointer' }} onClick={() => startEditTask(t)}>{t.title}</span>
                        {t.notes && <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>{t.notes}</span>}
                      </div>
                      <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', minHeight: 32 }} onClick={() => startEditTask(t)} title="Edit"><Pencil size={14} /></button>
                      <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', minHeight: 32, color: 'var(--danger)' }} onClick={() => handleDeleteTask(t.id)} title="Delete"><Trash2 size={14} /></button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )
        })}
        {tasks.filter((t) => !t.daily_plan_item_id).length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div className="card-title" style={{ marginBottom: 8 }}>General</div>
            {tasks.filter((t) => !t.daily_plan_item_id).map((t) => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                <button onClick={() => handleToggleTask(t.id, !t.completed)} style={{ flexShrink: 0, marginTop: 2 }} title={t.completed ? 'Mark incomplete' : 'Mark complete'}>
                  {t.completed ? <Check size={20} color="var(--success)" /> : <div style={{ width: 20, height: 20, border: '2px solid var(--text-muted)', borderRadius: 4 }} />}
                </button>
                {editingTaskId === t.id ? (
                  <div style={{ flex: 1, display: 'flex', gap: 8 }}>
                    <input className="input" value={editingTaskTitle} onChange={(e) => setEditingTaskTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveEditTask(); if (e.key === 'Escape') { setEditingTaskId(null); setEditingTaskTitle('') } }} style={{ flex: 1 }} autoFocus />
                    <button type="button" className="btn btn-primary" style={{ padding: '8px 12px' }} onClick={saveEditTask}>Save</button>
                  </div>
                ) : (
                  <>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? 'var(--text-muted)' : undefined, cursor: 'pointer' }} onClick={() => startEditTask(t)}>{t.title}</span>
                      {t.notes && <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>{t.notes}</span>}
                    </div>
                    <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', minHeight: 32 }} onClick={() => startEditTask(t)} title="Edit"><Pencil size={14} /></button>
                    <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', minHeight: 32, color: 'var(--danger)' }} onClick={() => handleDeleteTask(t.id)} title="Delete"><Trash2 size={14} /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Conversations */}
      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-title">
          <MessageCircle size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Add conversation
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="input"
              value={addConversationPlanItemId ?? ''}
              onChange={(e) => {
                setAddConversationPlanItemId(e.target.value || null)
                setAddConversationContactId(null)
              }}
              style={{ flex: 1, minWidth: 140 }}
            >
              <option value="">Select planned visit</option>
              {items.map((it) => {
                const c = it.customer as { name?: string }
                return (
                  <option key={it.id} value={it.id}>
                    {customerDisplayName(c ?? {})}
                  </option>
                )
              })}
            </select>
            <select
              className="input"
              value={addConversationContactId ?? ''}
              onChange={(e) => setAddConversationContactId(e.target.value || null)}
              style={{ flex: 1, minWidth: 140 }}
              disabled={!addConversationPlanItemId}
            >
              <option value="">Select contact</option>
              {addConversationPlanItemId && <option value="_general">General (no specific contact)</option>}
              {addConversationPlanItemId &&
                (() => {
                  const item = items.find((i) => i.id === addConversationPlanItemId)
                  const cust = item?.customer as { contacts?: { id: string; name?: string | null; role?: string | null; cell_number?: string | null }[] }
                  return (cust?.contacts ?? []).map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {[ct.name?.trim(), ct.role?.trim()].filter(Boolean).join(' – ') || 'Contact'}
                    </option>
                  ))
                })()}
              {addConversationPlanItemId && <option value="__add__">+ Add contact person</option>}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <input
              className="input"
              placeholder="What was discussed?"
              value={addConversationContent}
              onChange={(e) => setAddConversationContent(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddConversation()}
              style={{ flex: 1, minWidth: 180 }}
            />
            <button
              className="btn btn-primary"
              onClick={handleAddConversation}
              disabled={!addConversationPlanItemId || !addConversationContactId || (addConversationContactId !== '__add__' && !addConversationContent.trim())}
            >
              <Plus size={16} /> Add
            </button>
          </div>
        </div>
        {items.map((item) => {
          const cust = item.customer as { name?: string; contacts?: { id: string; name?: string | null; role?: string | null; cell_number?: string | null }[] }
          const itemConvos = conversations.filter((c) => c.daily_plan_item_id === item.id)
          if (itemConvos.length === 0) return null
          const byContact = itemConvos.reduce(
            (acc, conv) => {
              const key = conv.customer_contact_id ?? '_none'
              if (!acc[key]) acc[key] = []
              acc[key].push(conv)
              return acc
            },
            {} as Record<string, ConversationItem[]>
          )
          return (
            <div key={item.id} style={{ marginBottom: 16 }}>
              <div className="card-title" style={{ marginBottom: 8 }}>{customerDisplayName(cust ?? {})}</div>
              {Object.entries(byContact).map(([contactId, convos]) => {
                const contact = contactId === '_none' ? null : (cust?.contacts ?? []).find((ct) => ct.id === contactId)
                const contactLabel = contact ? [contact.name?.trim(), contact.role?.trim()].filter(Boolean).join(' – ') || 'Contact' : 'General'
                return (
                  <div key={contactId} style={{ marginBottom: 12 }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>{contactLabel}</span>
                    {convos.map((conv) => (
                      <div key={conv.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                        <span style={{ flex: 1 }}>{conv.content}</span>
                        <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', minHeight: 28, color: 'var(--danger)' }} onClick={() => handleDeleteConversation(conv.id)} title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {/* Success story */}
      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-title">Mini success today</div>
        <textarea
          className="textarea"
          placeholder="What went well?"
          value={successStory}
          onChange={(e) => setSuccessStory(e.target.value)}
          style={{ marginBottom: 8 }}
        />
        <button className="btn btn-primary" onClick={handleSaveSuccessStory}>
          Save
        </button>
      </div>

      {/* Add visit modal */}
      {showAddVisit && (
        <AddVisitModal
          profileId={profile?.id ?? ''}
          planItems={plan?.items ?? []}
          visits={visits}
          onSelect={handleAddVisit}
          onClose={() => setShowAddVisit(false)}
        />
      )}

      {/* Retail observation modal */}
      {showRetailObs && (
        <RetailObsModal
          onSave={handleRetailObs}
          onClose={() => setShowRetailObs(false)}
        />
      )}

      {/* Add contact person modal */}
      {addContactFor && (
        <AddContactModal
          customerId={addContactFor.customerId}
          customerName={addContactFor.customerName}
          onSave={async (name, cellNumber, title, spokenAbout) => {
            const created = await upsertCustomerContact(addContactFor.customerId, { name, cell_number: cellNumber, role: title })
            if (addContactFor.fromConversation) {
              await loadPlan()
              setAddConversationContactId(created.id)
              setAddContactFor(null)
              return
            }
            const taskTitle = `New Contact Person: ${name.trim() || 'Contact'}${title ? ` – ${title}` : ''}${cellNumber.trim() ? ` – ${cellNumber.trim()}` : ''}`
            const dailyPlanItemId = addContactFor.dailyPlanItemId
            const forPlan = tasks.filter((t) => t.daily_plan_item_id === dailyPlanItemId).length
            const taskPayload = {
              rep_id: profile!.id,
              task_date: today,
              title: taskTitle,
              task_type: 'other' as const,
              sort_order: forPlan,
              completed: true,
              completed_at: new Date().toISOString(),
              ...(spokenAbout && { notes: spokenAbout }),
            }
            try {
              await createCustomTask({ ...taskPayload, daily_plan_item_id: dailyPlanItemId })
            } catch {
              await createCustomTask(taskPayload)
            }
            await loadTasks()
            await loadPlan()
            setAddContactFor(null)
          }}
          onClose={() => setAddContactFor(null)}
        />
      )}
    </div>
  )
}

function AddVisitModal({
  profileId,
  planItems,
  visits,
  onSelect,
  onClose,
}: {
  profileId: string
  planItems: DailyPlanItemWithCustomer[]
  visits: Record<string, unknown>
  onSelect: (customerId: string, dailyPlanItemId?: string) => void
  onClose: () => void
}) {
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([])
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([])
  const [selectedArea, setSelectedArea] = useState<string | null>(null)

  const plannedWithoutVisit = planItems.filter((item) => {
    const hasVisit = Object.values(visits).some(
      (v) =>
        (v as { daily_plan_item_id?: string }).daily_plan_item_id === item.id ||
        (v as { customer_id?: string }).customer_id === item.customer_id
    )
    return !hasVisit
  })

  useEffect(() => {
    fetchAreas().then(setAreas)
  }, [])

  useEffect(() => {
    if (!selectedArea) return
    fetchCustomersByArea(selectedArea, profileId).then(setCustomers)
  }, [selectedArea, profileId])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 400,
          maxHeight: '70vh',
          overflow: 'auto',
          margin: 16,
          marginBottom: 100,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 16px 0' }}>Add visit</h3>

        {plannedWithoutVisit.length > 0 && (
          <>
            <div className="card-title">From today&apos;s plan</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
              {plannedWithoutVisit.map((item) => {
                const cust = item.customer as { id?: string; name?: string }
                return (
                  <button
                    key={item.id}
                    className="btn btn-ghost"
                    style={{ justifyContent: 'flex-start', fontSize: '1rem' }}
                    onClick={() => onSelect(item.customer_id ?? (cust?.id ?? ''), item.id)}
                  >
                    {customerDisplayName(cust ?? {})}
                  </button>
                )
              })}
            </div>
          </>
        )}

        <div className="card-title">Or add from area</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {areas.map((a) => (
            <button
              key={a.id}
              className={clsx('badge', selectedArea === a.id && 'badge-primary')}
              onClick={() => setSelectedArea(selectedArea === a.id ? null : a.id)}
            >
              {a.name}
            </button>
          ))}
        </div>
        {selectedArea && (
          <>
            <div className="card-title">Select customer</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {customers.slice(0, 20).map((c) => (
                <button
                  key={c.id}
                  className="btn btn-ghost"
                  style={{ justifyContent: 'flex-start', fontSize: '1rem' }}
                  onClick={() => onSelect(c.id)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </>
        )}
        <button className="btn btn-ghost" style={{ marginTop: 16, width: '100%' }} onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function RetailObsModal({ onSave, onClose }: { onSave: (store: string, type: string, notes: string) => void; onClose: () => void }) {
  const [storeName, setStoreName] = useState('')
  const [storeType, setStoreType] = useState('Checkers')
  const [notes, setNotes] = useState('')

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ width: '100%', maxWidth: 400, margin: 16, marginBottom: 100 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 16px 0' }}>Retail observation</h3>
        <input className="input" placeholder="Store name" value={storeName} onChange={(e) => setStoreName(e.target.value)} style={{ marginBottom: 12 }} />
        <select className="input" value={storeType} onChange={(e) => setStoreType(e.target.value)} style={{ marginBottom: 12 }}>
          <option>Checkers</option>
          <option>PnP</option>
          <option>Other</option>
        </select>
        <textarea className="textarea" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ marginBottom: 16 }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => onSave(storeName, storeType, notes)}>
            Save
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

function AddContactModal({
  customerId,
  customerName,
  onSave,
  onClose,
}: {
  customerId: string
  customerName: string
  onSave: (name: string, cellNumber: string, title?: string, spokenAbout?: string) => Promise<void>
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [cellNumber, setCellNumber] = useState('')
  const [spokenAbout, setSpokenAbout] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!name.trim() && !cellNumber.trim()) return
    setSaving(true)
    try {
      await onSave(name.trim(), cellNumber.trim(), title.trim() || undefined, spokenAbout.trim() || undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ width: '100%', maxWidth: 400, margin: 16, marginBottom: 100 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 8px 0' }}>Add contact person</h3>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: '0 0 16px 0' }}>New contact at {customerName}</p>
        <input
          className="input"
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <input
          className="input"
          placeholder="Title (e.g. Manager, Owner)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <input
          className="input"
          placeholder="Cell number"
          value={cellNumber}
          onChange={(e) => setCellNumber(e.target.value)}
          type="tel"
          style={{ marginBottom: 12 }}
        />
        <textarea
          className="input"
          placeholder="What we spoke about (checked up) — optional"
          value={spokenAbout}
          onChange={(e) => setSpokenAbout(e.target.value)}
          rows={3}
          style={{ marginBottom: 16, resize: 'vertical' }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSave} disabled={saving || (!name.trim() && !cellNumber.trim())}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

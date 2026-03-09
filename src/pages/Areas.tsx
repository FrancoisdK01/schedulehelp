import { useEffect, useState } from 'react'
import { fetchAreas, deleteArea, updateArea } from '../services/areas'
import { supabase } from '../lib/supabase'
import type { Area } from '../types/database'
import { Plus, MapPin, Trash2, Pencil, Check, X } from 'lucide-react'

export default function Areas() {
  const [areas, setAreas] = useState<Area[]>([])
  const [customerCounts, setCustomerCounts] = useState<Record<string, number>>({})
  const [showForm, setShowForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newRegion, setNewRegion] = useState('')
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editRegion, setEditRegion] = useState('')

  useEffect(() => {
    loadAreas()
  }, [])

  async function loadAreas() {
    setLoading(true)
    const a = await fetchAreas()
    setAreas(a)
    const counts: Record<string, number> = {}
    for (const area of a) {
      const { count } = await supabase
        .from('customers')
        .select('*', { count: 'exact', head: true })
        .eq('area_id', area.id)
        .is('deleted_at', null)
      counts[area.id] = count ?? 0
    }
    setCustomerCounts(counts)
    setLoading(false)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    await supabase.from('areas').insert({ name: newName.trim(), region: newRegion.trim() || null })
    setNewName('')
    setNewRegion('')
    setShowForm(false)
    loadAreas()
  }

  async function handleDelete(areaId: string, areaName: string, customerCount: number) {
    if (customerCount > 0 && !confirm(`"${areaName}" has ${customerCount} customers. They will be unassigned from this area. Continue?`)) return
    if (customerCount === 0 && !confirm(`Delete "${areaName}"?`)) return
    await deleteArea(areaId)
    if (editingId === areaId) setEditingId(null)
    loadAreas()
  }

  function startEdit(a: Area) {
    setEditingId(a.id)
    setEditName(a.name)
    setEditRegion(a.region ?? '')
  }

  function cancelEdit() {
    setEditingId(null)
  }

  async function saveEdit() {
    if (!editingId || !editName.trim()) return
    await updateArea(editingId, { name: editName.trim(), region: editRegion.trim() || null })
    setEditingId(null)
    loadAreas()
  }

  const GAUTENG_AREAS = ['Pretoria', 'Harties', 'West Rand', 'East Rand', 'Johannesburg Central', 'Johannesburg North']

  return (
    <div className="page">
      <h1 className="page-title">Areas</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
        Define areas for route planning. Use these when assigning customers and building weekly plans.
      </p>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-title">Areas ({areas.length})</div>
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
        ) : areas.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No areas yet. Create one below.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {areas.map((a) => (
              <li
                key={a.id}
                style={{
                  padding: '14px 0',
                  borderBottom: '1px solid var(--bg-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                {editingId === a.id ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="Area name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <select className="input" value={editRegion} onChange={(e) => setEditRegion(e.target.value)}>
                      <option value="">No region</option>
                      {GAUTENG_AREAS.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn btn-primary" onClick={saveEdit}>
                        <Check size={16} /> Save
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
                        <X size={16} /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <MapPin size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span style={{ fontWeight: 500 }}>{a.name}</span>
                      {a.region && <span className="badge badge-primary">{a.region}</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 0.875, color: 'var(--text-muted)' }}>
                        {customerCounts[a.id] ?? 0} customers
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => startEdit(a)}
                        style={{ padding: '4px 8px' }}
                        title="Edit area"
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => handleDelete(a.id, a.name, customerCounts[a.id] ?? 0)}
                        style={{ color: 'var(--danger)', padding: '4px 8px' }}
                        title="Delete area"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {!showForm ? (
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={18} /> Add area
        </button>
      ) : (
        <form className="card" onSubmit={handleCreate}>
          <div className="card-title">New area</div>
          <input className="input" placeholder="Area name" value={newName} onChange={(e) => setNewName(e.target.value)} required style={{ marginBottom: 12 }} />
          <select className="input" value={newRegion} onChange={(e) => setNewRegion(e.target.value)} style={{ marginBottom: 12 }}>
            <option value="">Select region (optional)</option>
            {GAUTENG_AREAS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">Create</button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}

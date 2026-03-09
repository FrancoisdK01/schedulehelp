import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { fetchCustomers } from '../services/customers'
import { fetchAreas } from '../services/areas'
import ImportCustomers from '../components/ImportCustomers'
import type { Customer } from '../types/database'
import { Search, MapPin, Upload, Plus } from 'lucide-react'
import { createCustomer } from '../services/customers'

export default function CustomerList() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [areas, setAreas] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [areaFilter, setAreaFilter] = useState<string | null>(null)
  const [showImport, setShowImport] = useState(false)
  const [showAddCustomer, setShowAddCustomer] = useState(false)
  const [newName, setNewName] = useState('')
  const [newAreaId, setNewAreaId] = useState<string | null>(null)
  const [newAddress, setNewAddress] = useState('')
  const [areasList, setAreasList] = useState<{ id: string; name: string }[]>([])

  async function loadCustomers() {
    if (!profile?.id) return
    const data = await fetchCustomers(profile.role === 'admin' || profile.role === 'manager' ? undefined : profile.id)
    setCustomers(data)
  }

  useEffect(() => {
    if (!profile?.id) return
    loadCustomers()
    fetchAreas().then((a) => {
      const map: Record<string, string> = {}
      a.forEach((x) => { map[x.id] = x.name })
      setAreas(map)
      setAreasList(a)
    })
  }, [profile?.id, profile?.role])

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.id || !newName.trim()) return
    const customer = await createCustomer({
      name: newName.trim(),
      location_name: newName.trim(),
      area_id: newAreaId,
      address: newAddress.trim() || null,
      address_navigation: newAddress.trim() || null,
      assigned_rep_id: profile.id,
      source: 'manual',
    })
    setNewName('')
    setNewAreaId(null)
    setNewAddress('')
    setShowAddCustomer(false)
    loadCustomers()
    navigate(`/customers/${customer.id}`)
  }

  const filtered = customers.filter((c) => {
    const matchSearch = !search || c.name.toLowerCase().includes(search.toLowerCase()) || (c.location_name?.toLowerCase().includes(search.toLowerCase()))
    const matchArea = !areaFilter || c.area_id === areaFilter
    return matchSearch && matchArea
  })

  return (
    <div className="page">
      <h1 className="page-title">Customers</h1>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button
          className="btn btn-primary"
          onClick={() => setShowAddCustomer(true)}
        >
          <Plus size={18} /> Add customer
        </button>
        <button
          className={`btn ${showImport ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setShowImport(!showImport)}
        >
          <Upload size={18} /> {showImport ? 'Hide import' : 'Import from Excel'}
        </button>
      </div>
      {showAddCustomer && (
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
          onClick={() => setShowAddCustomer(false)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: 400, margin: 16, marginBottom: 100 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px 0' }}>Add customer</h3>
            <form onSubmit={handleAddCustomer}>
              <input
                className="input"
                placeholder="Name *"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                style={{ marginBottom: 12 }}
              />
              <select
                className="input"
                value={newAreaId ?? ''}
                onChange={(e) => setNewAreaId(e.target.value || null)}
                style={{ marginBottom: 12 }}
              >
                <option value="">Select area (optional)</option>
                {areasList.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Address (optional)"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                style={{ marginBottom: 16 }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary">Add</button>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddCustomer(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showImport && (
        <ImportCustomers
          onImportComplete={loadCustomers}
          onCancel={() => setShowImport(false)}
        />
      )}
      <div style={{ position: 'relative', marginBottom: 12 }}>
        <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        <input
          className="input"
          placeholder="Search customers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ paddingLeft: 44 }}
        />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <button
          className={`badge ${!areaFilter ? 'badge-primary' : ''}`}
          style={{ background: !areaFilter ? undefined : 'var(--bg-elevated)' }}
          onClick={() => setAreaFilter(null)}
        >
          All
        </button>
        {Object.entries(areas).map(([id, name]) => (
          <button
            key={id}
            className={`badge ${areaFilter === id ? 'badge-primary' : ''}`}
            style={{ background: areaFilter === id ? undefined : 'var(--bg-elevated)' }}
            onClick={() => setAreaFilter(areaFilter === id ? null : id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.slice(0, 50).map((c) => (
          <Link key={c.id} to={`/customers/${c.id}`} className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{c.name}</div>
            {c.area_id && <span style={{ fontSize: 0.875, color: 'var(--text-muted)' }}><MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />{areas[c.area_id]}</span>}
          </Link>
        ))}
      </div>
      {filtered.length > 50 && <p style={{ color: 'var(--text-muted)', marginTop: 12 }}>Showing 50 of {filtered.length}. Use search to narrow.</p>}
    </div>
  )
}

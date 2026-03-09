import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import { fetchCustomer, updateCustomer, upsertCustomerContact, updateCustomerContact, deleteCustomerContact } from '../services/customers'
import { fetchAreas } from '../services/areas'
import { supabase } from '../lib/supabase'
import type { CustomerWithRelations } from '../types/database'
import type { CustomerType } from '../types/database'
import { Copy, ArrowLeft, Plus, Trash2 } from 'lucide-react'

const CUSTOMER_TYPES: { value: CustomerType; label: string }[] = [
  { value: 'on_trade', label: 'On-trade' },
  { value: 'off_con', label: 'Off-con' },
  { value: 'retail', label: 'Retail' },
  { value: 'prospect', label: 'Prospect' },
]

export default function CustomerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  useAuth()
  const [customer, setCustomer] = useState<CustomerWithRelations | null>(null)
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([])
  const [visits, setVisits] = useState<unknown[]>([])
  const [saving, setSaving] = useState(false)

  // Editable fields
  const [areaId, setAreaId] = useState<string | null>(null)
  const [priorityTier, setPriorityTier] = useState(2)
  const [customerType, setCustomerType] = useState<CustomerType>('on_trade')
  const [contacts, setContacts] = useState<{ id?: string; name: string; title: string; cell_number: string }[]>([])

  useEffect(() => {
    if (!id) return
    fetchCustomer(id).then((c) => {
      setCustomer(c)
      if (c) {
        setAreaId(c.area_id ?? null)
        setPriorityTier(c.priority_tier)
        setCustomerType(c.customer_type)
        setContacts(
          (c.contacts ?? []).map((x) => ({
            id: x.id,
            name: x.name ?? '',
            title: x.role ?? '',
            cell_number: x.cell_number ?? '',
          }))
        )
        if ((c.contacts ?? []).length === 0) {
          setContacts([{ name: '', title: '', cell_number: '' }])
        }
      }
    })
    fetchAreas().then(setAreas)
    supabase
      .from('visits')
      .select('*')
      .eq('customer_id', id)
      .order('visit_date', { ascending: false })
      .limit(10)
      .then(({ data }) => setVisits(data ?? []))
  }, [id])

  async function handleSave() {
    if (!id || !customer) return
    setSaving(true)
    try {
      await updateCustomer(id, {
        area_id: areaId,
        priority_tier: priorityTier,
        customer_type: customerType,
      })
      const keptIds = new Set<string>()
      for (const c of contacts) {
        if (!c.name && !c.cell_number) {
          if (c.id) await deleteCustomerContact(c.id)
          continue
        }
        if (c.id) {
          await updateCustomerContact(c.id, { name: c.name, cell_number: c.cell_number, role: c.title })
          keptIds.add(c.id)
        } else {
          const created = await upsertCustomerContact(id, {
            name: c.name,
            cell_number: c.cell_number,
            role: c.title,
            sort_order: contacts.indexOf(c),
          })
          keptIds.add(created.id)
        }
      }
      for (const existing of customer.contacts ?? []) {
        if (!keptIds.has(existing.id)) {
          await deleteCustomerContact(existing.id)
        }
      }
      const updated = await fetchCustomer(id)
      setCustomer(updated)
      setContacts(
        (updated?.contacts ?? []).map((x) => ({
          id: x.id,
          name: x.name ?? '',
          title: x.role ?? '',
          cell_number: x.cell_number ?? '',
        }))
      )
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  function addContact() {
    setContacts((prev) => [...prev, { name: '', title: '', cell_number: '' }])
  }

  async function removeContact(index: number) {
    const c = contacts[index]
    if (c?.id) {
      try {
        await deleteCustomerContact(c.id)
        setCustomer((prev) => prev ? { ...prev, contacts: (prev.contacts ?? []).filter((x) => x.id !== c.id) } : null)
      } catch (e) {
        console.error('Failed to delete contact:', e)
        alert('Could not delete contact. Please try again.')
        return
      }
    }
    setContacts((prev) => prev.filter((_, i) => i !== index))
  }

  function updateContact(index: number, field: 'name' | 'title' | 'cell_number', value: string) {
    setContacts((prev) => prev.map((c, i) => (i === index ? { ...c, [field]: value } : c)))
  }

  if (!customer) return <div className="page">Loading...</div>

  const addr = customer.address_navigation ?? customer.address

  return (
    <div className="page">
      <button className="btn btn-ghost" style={{ marginBottom: 16 }} onClick={() => navigate(-1)}>
        <ArrowLeft size={18} /> Back
      </button>
      <h1 className="page-title">{customer.name}</h1>
      {customer.location_name && customer.location_name !== customer.name && (
        <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>{customer.location_name}</p>
      )}

      {/* Editable details */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">Area</div>
        <select
          className="input"
          value={areaId ?? ''}
          onChange={(e) => setAreaId(e.target.value || null)}
          style={{ marginBottom: 12 }}
        >
          <option value="">No area</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        <div className="card-title">Type</div>
        <select
          className="input"
          value={customerType}
          onChange={(e) => setCustomerType(e.target.value as CustomerType)}
          style={{ marginBottom: 12 }}
        >
          {CUSTOMER_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <div className="card-title">Priority (target visits in 6 weeks)</div>
        <select
          className="input"
          value={priorityTier}
          onChange={(e) => setPriorityTier(Number(e.target.value))}
          style={{ marginBottom: 12 }}
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} {n === 5 ? '(most visits in 6 weeks)' : n === 1 ? '(least)' : ''}
            </option>
          ))}
        </select>

        <div className="card-title">Contacts</div>
        {contacts.map((c, i) => (
          <div key={c.id ?? i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              placeholder="Name"
              value={c.name}
              onChange={(e) => updateContact(i, 'name', e.target.value)}
              style={{ flex: 1, minWidth: 100 }}
            />
            <input
              className="input"
              placeholder="Title (e.g. Manager)"
              value={c.title}
              onChange={(e) => updateContact(i, 'title', e.target.value)}
              style={{ flex: 1, minWidth: 100 }}
            />
            <input
              className="input"
              placeholder="Cell"
              value={c.cell_number}
              onChange={(e) => updateContact(i, 'cell_number', e.target.value)}
              style={{ flex: 1, minWidth: 100 }}
            />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => removeContact(i)}
              style={{ color: 'var(--danger)', padding: '0 12px' }}
              title="Remove"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={addContact} style={{ marginTop: 4 }}>
          <Plus size={16} /> Add contact
        </button>

        <button
          className="btn btn-primary"
          style={{ width: '100%', marginTop: 16 }}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      {addr && (
        <div style={{ marginBottom: 16 }}>
          <button className="btn btn-ghost" onClick={() => navigator.clipboard.writeText(addr)}>
            <Copy size={16} /> Copy address
          </button>
          <p style={{ fontSize: 0.875, color: 'var(--text-muted)', marginTop: 4 }}>{addr}</p>
        </div>
      )}

      <div className="card">
        <div className="card-title">Recent visits</div>
        {visits.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No visits yet</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {(visits as { visit_date: string; status: string }[]).map((v) => (
              <li key={Math.random()} style={{ padding: '8px 0', borderBottom: '1px solid var(--bg-elevated)' }}>
                {format(new Date(v.visit_date), 'MMM d, yyyy')} – {v.status}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

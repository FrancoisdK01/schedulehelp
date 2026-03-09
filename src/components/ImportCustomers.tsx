import { useState, useCallback, useEffect, useRef } from 'react'
import { useAuth } from '../hooks/useAuth'
import * as XLSX from 'xlsx'
import { supabase } from '../lib/supabase'
import { fetchAreas, createArea } from '../services/areas'

interface ParsedRow {
  [key: string]: string | number
}

const FIELD_MAP: Record<string, string> = {
  name: 'name',
  'location name': 'name',
  'location_name': 'name',
  'customer name': 'name',
  'customer_name': 'name',
  address: 'address',
  'physical address': 'address',
  suburb: 'suburb',
  area: 'area',
  region: 'region',
  contact: 'contact1',
  'contact 1': 'contact1',
  'contact1': 'contact1',
  'contact 2': 'contact2',
  'contact2': 'contact2',
  'cell': 'cell1',
  'cell number': 'cell1',
  'phone': 'cell1',
  'consumption': 'consumption',
  'consumptio n': 'consumption',
}

interface ImportCustomersProps {
  onImportComplete?: () => void
  onCancel?: () => void
}

export default function ImportCustomers({ onImportComplete, onCancel }: ImportCustomersProps) {
  const { profile } = useAuth()
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([])
  const [defaultAreaId, setDefaultAreaId] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'preview' | 'importing' | 'done'>('idle')
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchAreas().then(setAreas)
  }, [])

  function processFile(f: File) {
    const reader = new FileReader()
    reader.onload = (ev) => {
      const data = ev.target?.result
      if (!data) return
      const isArrayBuffer = data instanceof ArrayBuffer
      const wb = XLSX.read(data, { type: isArrayBuffer ? 'array' : 'binary', cellDates: false, cellNF: false })
      const ws = wb.Sheets[wb.SheetNames[0]]
      if (!ws) return
      const json = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false }) as (string | number)[][]
      if (!json.length) return
      const hdrs = (json[0] ?? []) as (string | number)[]
      const cleanHeaders = hdrs.map((h, i) => {
        const s = String(h ?? '').trim().toLowerCase()
        return s || `col_${i}`
      })
      setHeaders(cleanHeaders)
      const map: Record<string, string> = {}
      cleanHeaders.forEach((h) => {
        const target = FIELD_MAP[h] ?? (h.startsWith('col_') ? '' : h)
        if (target) map[h] = target
      })
      setMapping(map)
      const dataRows = json.slice(1).map((row) => {
        const arr = (row as (string | number)[]) || []
        const obj: ParsedRow & { _raw?: (string | number)[] } = {}
        cleanHeaders.forEach((h, i) => {
          obj[h] = arr[i] === undefined || arr[i] === null ? '' : arr[i]
        })
        obj._raw = arr
        return obj
      })
      setRows(dataRows)
      setStatus('preview')
    }
    reader.readAsArrayBuffer(f)
  }

  const handleFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    processFile(f)
    e.target.value = ''
  }, [])

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    const f = e.dataTransfer.files?.[0]
    if (!f) return
    processFile(f)
  }

  async function handleImport() {
    if (!profile?.id || rows.length === 0) return
    setStatus('importing')
    const errors: string[] = []
    let imported = 0
    let skipped = 0
    const areaCache = new Map<string, string>()
    for (const a of areas) {
      areaCache.set(a.name.toLowerCase(), a.id)
    }

    async function getOrCreateArea(areaName: string): Promise<string | null> {
      if (!areaName || String(areaName).trim() === '') return null
      const trimmed = String(areaName).trim()
      const cached = areaCache.get(trimmed.toLowerCase())
      if (cached) return cached
      const created = await createArea({ name: trimmed })
      areaCache.set(trimmed.toLowerCase(), created.id)
      return created.id
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const nameKey = Object.entries(mapping).find(([, v]) => v === 'name')?.[0] ?? 'name'
      const name = (row[nameKey] ?? row['name'] ?? row['location name'] ?? (Object.entries(row).find(([k]) => k !== '_raw')?.[1])) as string
      if (!name || String(name).trim() === '') {
        skipped++
        continue
      }
      const address = (mapping['address'] ? row[mapping['address']] : row['address']) as string
      const suburb = (mapping['suburb'] ? row[mapping['suburb']] : row['suburb']) as string
      const areaName = (mapping['area'] ? row[mapping['area']] : row['area']) as string
      const consumptionVal = (mapping['consumption'] ? row[mapping['consumption']] : row['consumption']) as string
      const contact1 = (mapping['contact1'] ? row[mapping['contact1']] : row['contact1'] ?? row['contact']) as string
      const cell1 = (mapping['cell1'] ? row[mapping['cell1']] : row['cell1'] ?? row['cell']) as string

      let areaId: string | null = null
      if (areaName && String(areaName).trim()) {
        areaId = await getOrCreateArea(String(areaName))
      } else if (defaultAreaId) {
        areaId = defaultAreaId
      }

      const customerType = consumptionVal && String(consumptionVal).toUpperCase().trim() === 'ON' ? 'on_trade' : 'off_con'

      try {
        const { error } = await supabase.from('customers').insert({
          name: String(name).trim(),
          location_name: String(name).trim(),
          address: address ? String(address).trim() : null,
          address_navigation: address ? String(address).trim() : null,
          suburb: suburb ? String(suburb).trim() : null,
          area_id: areaId,
          customer_type: customerType,
          source: 'excel_import',
          assigned_rep_id: profile.id,
        })
        if (error) {
          errors.push(`Row ${i + 2}: ${error.message}`)
          skipped++
        } else {
          imported++
          if (contact1 || cell1) {
            const custRes = await supabase.from('customers').select('id').eq('name', String(name).trim()).single()
            if (custRes.data?.id) {
              await supabase.from('customer_contacts').insert({
                customer_id: custRes.data.id,
                name: contact1 ? String(contact1).trim() : null,
                cell_number: cell1 ? String(cell1).trim() : null,
              })
            }
          }
        }
      } catch (e) {
        errors.push(`Row ${i + 2}: ${(e as Error).message}`)
        skipped++
      }
    }

    setImportResult({ imported, skipped, errors: errors.slice(0, 20) })
    setStatus('done')
    onImportComplete?.()
  }

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-title">Import from Excel / CSV</div>
      <p style={{ fontSize: 0.875, color: 'var(--text-muted)', marginBottom: 12 }}>
        Columns: <strong>Area</strong> (creates area if new), <strong>Name</strong> (customer), <strong>Consumption</strong> (ON=on-trade, OFF=off-con). Optional: Contact, Cell, Address.
      </p>
      {status === 'idle' && (
        <div
          style={{
            cursor: 'pointer',
            textAlign: 'center',
            padding: 24,
            border: `2px dashed ${isDragging ? 'var(--accent)' : 'var(--bg-elevated)'}`,
            borderRadius: 8,
            transition: 'border-color 0.15s',
          }}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={handleFile}
            style={{ position: 'absolute', width: 0, height: 0, opacity: 0, overflow: 'hidden' }}
          />
          <p style={{ margin: 0, fontWeight: 500 }}>Drop file or click to select</p>
          <p style={{ fontSize: 0.875, color: 'var(--text-muted)', marginTop: 8 }}>Excel (.xlsx, .xls) or CSV</p>
        </div>
      )}
      {status === 'preview' && (
        <>
          <select className="input" value={defaultAreaId ?? ''} onChange={(e) => setDefaultAreaId(e.target.value || null)} style={{ marginBottom: 12 }}>
            <option value="">No default area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <div style={{ maxHeight: 150, overflow: 'auto', marginBottom: 12, fontSize: 0.75 }}>
            <table style={{ width: '100%' }}>
              <thead>
                <tr>
                  {headers.slice(0, 6).map((h) => (
                    <th key={h} style={{ textAlign: 'left', padding: 6 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((row, i) => {
                  const raw = (row as ParsedRow & { _raw?: (string | number)[] })._raw ?? []
                  return (
                    <tr key={i}>
                      {headers.slice(0, 6).map((h, colIndex) => {
                        const val = raw[colIndex] ?? row[h]
                        const disp = (val === undefined || val === null || val === '') ? '\u00A0' : String(val)
                        return (
                          <td key={h} style={{ padding: 6 }}>{disp.slice(0, 30)}</td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={handleImport}>Import {rows.length} rows</button>
            <button className="btn btn-ghost" onClick={() => { setStatus('idle'); setRows([]); onCancel?.() }}>Cancel</button>
          </div>
        </>
      )}
      {status === 'importing' && <p style={{ color: 'var(--text-muted)' }}>Importing...</p>}
      {status === 'done' && importResult && (
        <>
          <p>Imported: {importResult.imported} | Skipped: {importResult.skipped}</p>
          {importResult.errors.length > 0 && (
            <details style={{ marginBottom: 12 }}>
              <summary>Errors</summary>
              <ul style={{ fontSize: 0.875, color: 'var(--danger)' }}>
                {importResult.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </details>
          )}
          <button className="btn btn-ghost" onClick={() => { setStatus('idle'); setRows([]); setImportResult(null); onCancel?.() }}>
            Done
          </button>
        </>
      )}
    </div>
  )
}

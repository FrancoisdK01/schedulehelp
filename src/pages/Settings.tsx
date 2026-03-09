import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { LogOut } from 'lucide-react'

export default function Settings() {
  const { profile, signOut, updateProfile } = useAuth()
  const [target, setTarget] = useState(profile?.daily_visit_target ?? 8)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setTarget(profile?.daily_visit_target ?? 8)
  }, [profile?.daily_visit_target])

  async function handleSignOut() {
    await signOut()
    window.location.href = '/login'
  }

  async function handleSaveTarget() {
    const n = Math.max(1, Math.min(99, Math.round(Number(target) || 8)))
    setTarget(n)
    setSaving(true)
    await updateProfile({ daily_visit_target: n })
    setSaving(false)
  }

  return (
    <div className="page">
      <h1 className="page-title">Settings</h1>
      <div className="card">
        <div className="card-title">Profile</div>
        <p>Name: {profile?.full_name ?? '—'}</p>
        <p>Email: {profile?.email ?? '—'}</p>
        <p>Role: {profile?.role ?? 'rep'}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <label htmlFor="daily-target">Daily visit target:</label>
          <input
            id="daily-target"
            type="number"
            className="input"
            min={1}
            max={99}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value) || 8)}
            onBlur={handleSaveTarget}
            style={{ width: 72 }}
          />
          <button type="button" className="btn btn-primary" onClick={handleSaveTarget} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
      <button className="btn btn-ghost" style={{ color: 'var(--danger)', width: '100%' }} onClick={handleSignOut}>
        <LogOut size={18} /> Sign out
      </button>
    </div>
  )
}

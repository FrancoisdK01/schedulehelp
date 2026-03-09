import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (isSignUp) {
      const { error } = await signUp(email, password)
      if (error) {
        const msg = error.message?.includes('429') || error.message?.toLowerCase().includes('too many')
          ? 'Too many signup attempts. Please wait a few minutes and try again.'
          : error.message
        setError(msg)
      } else setError('Check your email to confirm your account.')
    } else {
      const { error } = await signIn(email, password)
      if (error) {
        const msg = error.message?.includes('429') || error.message?.toLowerCase().includes('too many')
          ? 'Too many attempts. Please wait a few minutes and try again.'
          : error.message
        setError(msg)
      } else navigate('/')
    }
  }

  return (
    <div className="page" style={{ paddingTop: '20vh', maxWidth: 360 }}>
      <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 32 }}>
        ScheduleHelp
      </h1>
      <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginBottom: 24 }}>
        Field sales planning & feedback
      </p>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          className="input"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={{ marginBottom: 12 }}
        />
        <input
          type="password"
          className="input"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          style={{ marginBottom: 16 }}
        />
        {error && (
          <div style={{ marginBottom: 16 }}>
            <p style={{ color: 'var(--danger)', fontSize: 0.875, marginBottom: 0 }}>{error}</p>
            {(error.includes('429') || error.toLowerCase().includes('too many')) && (
              <p style={{ color: 'var(--text-muted)', fontSize: 0.75, marginTop: 8 }}>
                <strong>Workaround:</strong> Go to Supabase Dashboard → Authentication → Users → Add user. Create a user with email & password, then sign in here.
              </p>
            )}
          </div>
        )}
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
          {isSignUp ? 'Sign up' : 'Sign in'}
        </button>
      </form>
      <button
        type="button"
        className="btn btn-ghost"
        style={{ width: '100%', marginTop: 16 }}
        onClick={() => setIsSignUp(!isSignUp)}
      >
        {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
      </button>
    </div>
  )
}

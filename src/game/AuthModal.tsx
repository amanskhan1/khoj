import React, { useState } from 'react'
import { loginUser, registerUser, type AuthScope, type AuthUser } from './authClient'

export function AuthModal({
  title = 'Inspector Sign In',
  subtitle = 'Dehradun Thana · Secure Case Access',
  onSuccess,
  onClose,
  allowRegister = true,
  scope = 'player',
}: {
  title?: string
  subtitle?: string
  onSuccess: (user: AuthUser) => void
  onClose?: () => void
  allowRegister?: boolean
  scope?: AuthScope
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res =
        mode === 'login'
          ? await loginUser(email, password, scope)
          : await registerUser(name, email, password)
      if (!res.ok || !res.user) {
        setError(res.error || 'Authentication failed.')
        return
      }
      onSuccess(res.user)
    } catch {
      setError('Server unreachable. Check if dev/start server is running.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={e => {
        if (onClose && e.target === e.currentTarget) onClose()
      }}
    >
      <div className="auth-card">
        <div className="auth-head">
          <div>
            <small>{subtitle}</small>
            <h2>{mode === 'login' ? title : 'Create Account'}</h2>
          </div>
          {onClose && (
            <button type="button" className="auth-close" onClick={onClose} aria-label="Close">
              ✕
            </button>
          )}
        </div>

        {allowRegister && (
          <div className="auth-tabs">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => { setMode('login'); setError('') }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'active' : ''}
              onClick={() => { setMode('register'); setError('') }}
            >
              Register
            </button>
          </div>
        )}

        <form className="auth-form" onSubmit={submit}>
          {mode === 'register' && (
            <label>
              <span>Full Name</span>
              <input
                type="text"
                placeholder="Inspector Rahul"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                minLength={2}
                autoFocus
              />
            </label>
          )}
          <label>
            <span>Email Address</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus={mode === 'login'}
            />
          </label>
          <label>
            <span>Password</span>
            <input
              type="password"
              placeholder={mode === 'register' ? 'Min 6 characters' : '••••••••'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 6 : 1}
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In →' : 'Create Account →'}
          </button>
        </form>
      </div>
    </div>
  )
}

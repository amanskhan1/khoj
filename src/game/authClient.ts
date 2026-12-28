export type AuthUser = {
  id: string
  name: string
  email: string
  role: 'player' | 'admin'
  disabled: boolean
  createdAt: string
  lastLoginAt: string | null
}

export type AuthScope = 'player' | 'admin'

export async function fetchCurrentUser(scope: AuthScope = 'player'): Promise<AuthUser | null> {
  try {
    const query = scope === 'admin' ? '?scope=admin' : ''
    const res = await fetch(`/api/auth/me${query}`, { credentials: 'same-origin' })
    if (!res.ok) return null
    const data = await res.json()
    return data?.ok ? (data.user as AuthUser) : null
  } catch {
    return null
  }
}

export async function loginUser(
  email: string,
  password: string,
  scope: AuthScope = 'player',
): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(scope === 'admin' ? { 'X-Khoj-Scope': 'admin' } : {}),
    },
    credentials: 'same-origin',
    body: JSON.stringify({ email, password, scope }),
  })
  return res.json()
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ name, email, password }),
  })
  return res.json()
}

export async function logoutUser(scope: AuthScope = 'player'): Promise<void> {
  const query = scope === 'admin' ? '?scope=admin' : ''
  await fetch(`/api/auth/logout${query}`, { method: 'POST', credentials: 'same-origin' }).catch(() => {})
}

export type PublishedCaseMeta = {
  id: string
  title: string
  hindiTitle: string
  location: string
  difficulty: string
  duration: string
  summary: string
  available: boolean
  publishedAt?: string
}

export async function fetchPublishedCases(): Promise<PublishedCaseMeta[]> {
  try {
    const res = await fetch('/api/cases/published', { credentials: 'same-origin' })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data?.cases) ? (data.cases as PublishedCaseMeta[]) : []
  } catch {
    return []
  }
}

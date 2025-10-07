import { useEffect, useState } from 'react'
import { api } from '../api'
import { AuthCtx, type User } from './useAuth'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null)
  async function refresh() {
    try {
      const u = await api('/api/auth/me')
      setUser(u)
    } catch {
      setUser(null)
    }
  }
  useEffect(() => { refresh() }, [])
  return <AuthCtx.Provider value={{ user, refresh }}>{children}</AuthCtx.Provider>
}
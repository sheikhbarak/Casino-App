import { createContext, useContext } from 'react'

export type UserRole = 'USER' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN'

export type User = { 
  id: number
  email: string
  balance: number
  role: UserRole
} | null

export const AuthCtx = createContext<{ user: User; refresh: () => Promise<void> } | null>(null)

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('AuthProvider missing')
  return ctx
}
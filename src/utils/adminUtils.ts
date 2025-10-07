import type { User, UserRole } from '../auth/useAuth'

export const isAdmin = (user: User): boolean => {
  return user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
}

export const isModerator = (user: User): boolean => {
  return user?.role === 'MODERATOR' || isAdmin(user)
}

export const isSuperAdmin = (user: User): boolean => {
  return user?.role === 'SUPER_ADMIN'
}

export const hasPermission = (user: User, requiredRole: UserRole): boolean => {
  if (!user) return false
  
  const roleHierarchy: Record<UserRole, number> = {
    'USER': 0,
    'MODERATOR': 1,
    'ADMIN': 2,
    'SUPER_ADMIN': 3
  }
  
  return roleHierarchy[user.role] >= roleHierarchy[requiredRole]
}

export const formatRole = (role: UserRole): string => {
  switch (role) {
    case 'USER':
      return 'User'
    case 'MODERATOR':
      return 'Moderator'
    case 'ADMIN':
      return 'Admin'
    case 'SUPER_ADMIN':
      return 'Super Admin'
    default:
      return 'Unknown'
  }
}

export const getRoleColor = (role: UserRole): string => {
  switch (role) {
    case 'USER':
      return 'text-gray-600 bg-gray-100'
    case 'MODERATOR':
      return 'text-blue-600 bg-blue-100'
    case 'ADMIN':
      return 'text-purple-600 bg-purple-100'
    case 'SUPER_ADMIN':
      return 'text-red-600 bg-red-100'
    default:
      return 'text-gray-600 bg-gray-100'
  }
}
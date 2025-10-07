import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { isAdmin } from '../utils/adminUtils'
import { AdminLayout } from './AdminLayout'
import { AdminDashboard } from '../pages/AdminDashboard'
import { UserManagement } from '../pages/UserManagement'
import { GameSettings } from '../pages/GameSettings'
import { Analytics } from '../pages/Analytics'

// Protected Route Component
function ProtectedAdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()

  if (!user || !isAdmin(user)) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export function AdminRoutes() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <Routes>
          <Route path="/" element={<AdminDashboard />} />
          <Route path="/dashboard" element={<AdminDashboard />} />
          <Route path="/users" element={<UserManagement />} />
          <Route path="/settings" element={<GameSettings />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </AdminLayout>
    </ProtectedAdminRoute>
  )
}
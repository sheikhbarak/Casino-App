import { useState, useEffect } from 'react'
import { api } from '../api'

interface OverviewData {
  totalUsers: number
  activeUsersToday: number
  totalRevenue: number
  revenueToday: number
  totalGames: number
  gamesToday: number
}

export function AdminDashboard() {
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchOverview()
  }, [])

  const fetchOverview = async () => {
    try {
      setLoading(true)
      const data = await api('/api/admin/analytics/overview')
      setOverview(data.overview)
      setError(null)
    } catch (err) {
      setError('Failed to fetch overview data')
      console.error('Error fetching overview:', err)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <div className="mt-2 text-sm text-red-700">
              <p>{error}</p>
            </div>
            <div className="mt-4">
              <button
                onClick={fetchOverview}
                className="bg-red-100 px-3 py-2 rounded-md text-sm font-medium text-red-800 hover:bg-red-200"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!overview) return null

  const stats = [
    {
      name: 'Total Users',
      value: overview.totalUsers.toLocaleString(),
      icon: '👥',
      color: 'bg-blue-500'
    },
    {
      name: 'Active Users Today',
      value: overview.activeUsersToday.toLocaleString(),
      icon: '🟢',
      color: 'bg-green-500'
    },
    {
      name: 'Total Revenue',
      value: formatCurrency(overview.totalRevenue),
      icon: '💰',
      color: 'bg-yellow-500'
    },
    {
      name: 'Revenue Today',
      value: formatCurrency(overview.revenueToday),
      icon: '📈',
      color: 'bg-purple-500'
    },
    {
      name: 'Total Games',
      value: overview.totalGames.toLocaleString(),
      icon: '🎮',
      color: 'bg-indigo-500'
    },
    {
      name: 'Games Today',
      value: overview.gamesToday.toLocaleString(),
      icon: '🎯',
      color: 'bg-pink-500'
    }
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Admin Dashboard</h1>
        <p className="text-gray-600">Overview of your casino platform</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.map((stat) => (
          <div key={stat.name} className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className={`${stat.color} rounded-lg p-3`}>
                <span className="text-2xl">{stat.icon}</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
            <div className="text-center">
              <span className="text-2xl mb-2 block">👥</span>
              <span className="text-sm font-medium text-gray-700">Manage Users</span>
            </div>
          </button>
          
          <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
            <div className="text-center">
              <span className="text-2xl mb-2 block">🎮</span>
              <span className="text-sm font-medium text-gray-700">Game Settings</span>
            </div>
          </button>
          
          <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
            <div className="text-center">
              <span className="text-2xl mb-2 block">📈</span>
              <span className="text-sm font-medium text-gray-700">View Analytics</span>
            </div>
          </button>
          
          <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
            <div className="text-center">
              <span className="text-2xl mb-2 block">⚙️</span>
              <span className="text-sm font-medium text-gray-700">Site Settings</span>
            </div>
          </button>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">System Status</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-3"></div>
              <span className="text-sm font-medium text-green-800">Database Connection</span>
            </div>
            <span className="text-sm text-green-600">Healthy</span>
          </div>
          
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-3"></div>
              <span className="text-sm font-medium text-green-800">API Server</span>
            </div>
            <span className="text-sm text-green-600">Running</span>
          </div>
          
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-3"></div>
              <span className="text-sm font-medium text-green-800">WebSocket Server</span>
            </div>
            <span className="text-sm text-green-600">Active</span>
          </div>
        </div>
      </div>
    </div>
  )
}
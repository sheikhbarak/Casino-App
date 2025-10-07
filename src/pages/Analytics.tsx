import { useState, useEffect, useRef } from 'react'
import { api } from '../api'

interface RevenueData {
  date: string
  revenue: number
  deposits: number
  withdrawals: number
}

interface GameStats {
  gameType: string
  totalPlayed: number
  totalRevenue: number
  averageBet: number
  popularityRank: number
}

interface UserStats {
  totalUsers: number
  activeUsers: number
  newUsersToday: number
  retentionRate: number
}

interface ActivePlayer {
  sessionId: string
  user: { id: number; username: string; email: string }
  startTime: string
  lastActivity: string
  totalBets: number
  totalWagered: number
  totalWon: number
  gamesPlayed: number
}

interface LiveStats {
  activePlayersCount: number
  gamesLastHour: number
  revenueLastHour: number
  revenueToday: number
  activeUsersLastHour: number
}

interface RecentTransaction {
  id: number
  type: string
  amount: number
  user: { id: number; username: string; email: string }
  createdAt: string
}

interface GameRevenueData {
  gameType: string
  totalGames: number
  totalBets: number
  totalWins: number
  revenue: number
  averageBet: number
  averageMultiplier: number
  houseEdge: number
}

interface ActivityHeatmap {
  activityByType: Array<{ activityType: string; _count: { id: number } }>
  hourlyDistribution: Array<{ hour: string; count: number }>
  dailyDistribution: Array<{ date: string; count: number }>
}

interface FinancialReport {
  historicalData: Array<{ date: string; revenue: number; deposits: number; withdrawals: number }>
  projections: Array<{ 
    date: string; 
    projectedRevenue: number; 
    projectedDeposits: number; 
    projectedWithdrawals: number; 
    confidence: number 
  }>
  summary: {
    avgDailyRevenue: number
    avgDailyDeposits: number
    avgDailyWithdrawals: number
    projectedMonthlyRevenue: number
    projectedMonthlyProfit: number
  }
}

interface RiskEvent {
  id: number
  eventType: string
  severity: string
  description: string
  isResolved: boolean
  createdAt: string
  user: { id: number; username: string; email: string }
  resolver?: { id: number; username: string; email: string }
}

interface RiskSummary {
  severity: string
  eventType: string
  _count: { id: number }
}

export function Analytics() {
  // Original state
  const [revenueData, setRevenueData] = useState<RevenueData[]>([])
  const [gameStats, setGameStats] = useState<GameStats[]>([])
  const [userStats, setUserStats] = useState<UserStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('7d')

  // New enhanced state
  const [activeTab, setActiveTab] = useState<'overview' | 'realtime' | 'revenue' | 'activity' | 'financial' | 'risk'>('overview')
  const [activePlayers, setActivePlayers] = useState<ActivePlayer[]>([])
  const [liveStats, setLiveStats] = useState<LiveStats | null>(null)
  const [recentTransactions, setRecentTransactions] = useState<RecentTransaction[]>([])
  const [gameRevenueData, setGameRevenueData] = useState<GameRevenueData[]>([])
  const [activityHeatmap, setActivityHeatmap] = useState<ActivityHeatmap | null>(null)
  const [financialReport, setFinancialReport] = useState<FinancialReport | null>(null)
  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([])
  const [riskSummary, setRiskSummary] = useState<RiskSummary[]>([])
  const [realTimeEnabled, setRealTimeEnabled] = useState(false)
  
  // Refs for intervals
  const realTimeInterval = useRef<number | null>(null)

  useEffect(() => {
    fetchAnalytics()
    fetchEnhancedData()
  }, [timeRange])

  useEffect(() => {
    if (realTimeEnabled) {
      startRealTimeUpdates()
    } else {
      stopRealTimeUpdates()
    }
    return () => stopRealTimeUpdates()
  }, [realTimeEnabled])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const [revenueResponse, gameResponse, userResponse] = await Promise.all([
        api(`/api/admin/analytics/revenue?range=${timeRange}`),
        api('/api/admin/analytics/games'),
        api('/api/admin/analytics/users')
      ])
      
      setRevenueData(revenueResponse.data)
      setGameStats(gameResponse.stats)
      setUserStats(userResponse.stats)
      setError(null)
    } catch (err) {
      setError('Failed to fetch analytics data')
      console.error('Error fetching analytics:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchEnhancedData = async () => {
    try {
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
      
      const [
        gameRevenueResponse,
        activityResponse,
        financialResponse,
        riskResponse
      ] = await Promise.all([
        api(`/api/admin/analytics/revenue/by-game?days=${days}`),
        api(`/api/admin/analytics/user-activity/heatmap?days=${days}`),
        api('/api/admin/analytics/financial/reports'),
        api('/api/admin/analytics/risk/events?limit=10')
      ])
      
      setGameRevenueData(gameRevenueResponse.revenueByGame)
      setActivityHeatmap(activityResponse)
      setFinancialReport(financialResponse)
      setRiskEvents(riskResponse.riskEvents)
      setRiskSummary(riskResponse.riskSummary)
    } catch (err) {
      console.error('Error fetching enhanced data:', err)
    }
  }

  const fetchRealTimeData = async () => {
    try {
      const [activePlayersResponse, liveStatsResponse] = await Promise.all([
        api('/api/admin/analytics/real-time/active-players'),
        api('/api/admin/analytics/real-time/live-stats')
      ])
      
      setActivePlayers(activePlayersResponse.activeSessions)
      setLiveStats(activePlayersResponse)
      setRecentTransactions(liveStatsResponse.recentTransactions)
    } catch (err) {
      console.error('Error fetching real-time data:', err)
    }
  }

  const startRealTimeUpdates = () => {
    fetchRealTimeData() // Initial fetch
    realTimeInterval.current = setInterval(fetchRealTimeData, 30000) // Update every 30 seconds
  }

  const stopRealTimeUpdates = () => {
    if (realTimeInterval.current) {
      clearInterval(realTimeInterval.current)
      realTimeInterval.current = null
    }
  }

  const resolveRiskEvent = async (eventId: number, resolution: string) => {
    try {
      await api(`/api/admin/analytics/risk/events/${eventId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolution })
      })
      
      // Refresh risk events
      const riskResponse = await api('/api/admin/analytics/risk/events?limit=10')
      setRiskEvents(riskResponse.riskEvents)
      setRiskSummary(riskResponse.riskSummary)
    } catch (err) {
      console.error('Error resolving risk event:', err)
    }
  }

  const formatCurrency = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString()
  }

  const getTimeRangeLabel = (range: string) => {
    switch (range) {
      case '7d': return 'Last 7 Days'
      case '30d': return 'Last 30 Days'
      case '90d': return 'Last 90 Days'
      default: return 'Last 7 Days'
    }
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
                onClick={fetchAnalytics}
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

  const totalRevenue = revenueData.reduce((sum, day) => sum + day.revenue, 0)
  const totalDeposits = revenueData.reduce((sum, day) => sum + day.deposits, 0)
  const totalWithdrawals = revenueData.reduce((sum, day) => sum + day.withdrawals, 0)

  const tabs = [
    { id: 'overview', name: 'Overview', icon: '📊' },
    { id: 'realtime', name: 'Real-time', icon: '⚡' },
    { id: 'revenue', name: 'Revenue', icon: '💰' },
    { id: 'activity', name: 'Activity', icon: '📈' },
    { id: 'financial', name: 'Financial', icon: '📋' },
    { id: 'risk', name: 'Risk Analysis', icon: '🛡️' }
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Analytics Dashboard</h1>
            <p className="text-gray-600">Comprehensive insights into your casino platform</p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium text-gray-700">Real-time Updates</label>
              <button
                onClick={() => setRealTimeEnabled(!realTimeEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  realTimeEnabled ? 'bg-green-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    realTimeEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as '7d' | '30d' | '90d')}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8 px-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.name}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-lg shadow">
        {activeTab === 'overview' && (
          <div className="p-6 space-y-6">
            {/* Revenue Overview */}
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Revenue Overview - {getTimeRangeLabel(timeRange)}
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-green-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-green-500 rounded-lg p-3">
                      <span className="text-2xl">💰</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-green-600">Total Revenue</p>
                      <p className="text-2xl font-bold text-green-900">{formatCurrency(totalRevenue)}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-blue-500 rounded-lg p-3">
                      <span className="text-2xl">📈</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-blue-600">Total Deposits</p>
                      <p className="text-2xl font-bold text-blue-900">{formatCurrency(totalDeposits)}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-red-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-red-500 rounded-lg p-3">
                      <span className="text-2xl">📉</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-red-600">Total Withdrawals</p>
                      <p className="text-2xl font-bold text-red-900">{formatCurrency(totalWithdrawals)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Simple Revenue Chart */}
              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="text-sm font-medium text-gray-700 mb-4">Daily Revenue Trend</h3>
                <div className="space-y-2">
                  {revenueData.map((day, index) => {
                    const maxRevenue = Math.max(...revenueData.map(d => d.revenue))
                    const width = maxRevenue > 0 ? (day.revenue / maxRevenue) * 100 : 0
                    
                    return (
                      <div key={index} className="flex items-center space-x-3">
                        <div className="w-20 text-xs text-gray-600">
                          {formatDate(day.date)}
                        </div>
                        <div className="flex-1 bg-gray-200 rounded-full h-4 relative">
                          <div
                            className="bg-green-500 h-4 rounded-full transition-all duration-300"
                            style={{ width: `${width}%` }}
                          ></div>
                        </div>
                        <div className="w-24 text-xs text-gray-900 text-right">
                          {formatCurrency(day.revenue)}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* User Statistics */}
            {userStats && (
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">User Statistics</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-600">{userStats.totalUsers.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">Total Users</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-green-600">{userStats.activeUsers.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">Active Users</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-purple-600">{userStats.newUsersToday.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">New Users Today</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-orange-600">{(userStats.retentionRate * 100).toFixed(1)}%</div>
                    <div className="text-sm text-gray-600">Retention Rate</div>
                  </div>
                </div>
              </div>
            )}

            {/* Game Statistics */}
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Game Performance</h2>
              
              {gameStats.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-400 text-6xl mb-4">🎮</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Game Data</h3>
                  <p className="text-gray-500">No game statistics available yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Game Type
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Games Played
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total Revenue
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Average Bet
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Popularity
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {gameStats.map((game) => (
                        <tr key={game.gameType} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <span className="text-2xl mr-3">
                                {game.gameType === 'slot' ? '🎰' : 
                                 game.gameType === 'dice' ? '🎲' : 
                                 game.gameType === 'crash' ? '💥' : '🎮'}
                              </span>
                              <span className="text-sm font-medium text-gray-900 capitalize">
                                {game.gameType}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {game.totalPlayed.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(game.totalRevenue)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(game.averageBet)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              game.popularityRank === 1 ? 'bg-yellow-100 text-yellow-800' :
                              game.popularityRank === 2 ? 'bg-gray-100 text-gray-800' :
                              game.popularityRank === 3 ? 'bg-orange-100 text-orange-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                              #{game.popularityRank}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'realtime' && (
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Real-time Monitoring</h2>
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${realTimeEnabled ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                <span className="text-sm text-gray-600">
                  {realTimeEnabled ? 'Live Updates Active' : 'Real-time Disabled'}
                </span>
              </div>
            </div>

            {/* Live Stats */}
            {liveStats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-blue-500 rounded-lg p-3">
                      <span className="text-2xl">👥</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-blue-600">Active Players</p>
                      <p className="text-2xl font-bold text-blue-900">{liveStats.activePlayersCount}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-green-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-green-500 rounded-lg p-3">
                      <span className="text-2xl">🎮</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-green-600">Games (Last Hour)</p>
                      <p className="text-2xl font-bold text-green-900">{liveStats.gamesLastHour || 0}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-purple-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-purple-500 rounded-lg p-3">
                      <span className="text-2xl">💰</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-purple-600">Revenue (Hour)</p>
                      <p className="text-2xl font-bold text-purple-900">{formatCurrency(liveStats.revenueLastHour || 0)}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-orange-50 rounded-lg p-4">
                  <div className="flex items-center">
                    <div className="bg-orange-500 rounded-lg p-3">
                      <span className="text-2xl">📈</span>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-orange-600">Revenue (Today)</p>
                      <p className="text-2xl font-bold text-orange-900">{formatCurrency(liveStats.revenueToday || 0)}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Active Players Table */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Active Players</h3>
              {activePlayers.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-gray-400 text-4xl mb-2">👥</div>
                  <p className="text-gray-500">No active players at the moment</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Player</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Session Duration</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Games Played</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Wagered</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Won</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Activity</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {activePlayers.map((player) => (
                        <tr key={player.sessionId} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{player.user.username}</div>
                            <div className="text-sm text-gray-500">{player.user.email}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {Math.round((new Date().getTime() - new Date(player.startTime).getTime()) / 60000)} min
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{player.gamesPlayed}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatCurrency(player.totalWagered)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatCurrency(player.totalWon)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {Math.round((new Date().getTime() - new Date(player.lastActivity).getTime()) / 1000)}s ago
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent Transactions */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Transactions</h3>
              {recentTransactions.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-gray-400 text-4xl mb-2">💳</div>
                  <p className="text-gray-500">No recent transactions</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentTransactions.map((transaction) => (
                    <div key={transaction.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          transaction.type === 'DEPOSIT' ? 'bg-green-100 text-green-600' :
                          transaction.type === 'WITHDRAWAL' ? 'bg-red-100 text-red-600' :
                          'bg-blue-100 text-blue-600'
                        }`}>
                          {transaction.type === 'DEPOSIT' ? '⬇️' : 
                           transaction.type === 'WITHDRAWAL' ? '⬆️' : '🎮'}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">{transaction.user.username}</div>
                          <div className="text-sm text-gray-500">{transaction.type}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-medium ${
                          transaction.type === 'DEPOSIT' ? 'text-green-600' :
                          transaction.type === 'WITHDRAWAL' ? 'text-red-600' :
                          'text-blue-600'
                        }`}>
                          {formatCurrency(Math.abs(transaction.amount))}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(transaction.createdAt).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'revenue' && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900">Revenue Analysis by Game Type</h2>
            
            {gameRevenueData.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 text-6xl mb-4">💰</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Revenue Data</h3>
                <p className="text-gray-500">No revenue data available for the selected period.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Game Type</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Games</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Bets</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Wins</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Revenue</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Avg Bet</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">House Edge</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {gameRevenueData.map((game) => (
                      <tr key={game.gameType} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="text-2xl mr-3">
                              {game.gameType === 'slot' ? '🎰' : 
                               game.gameType === 'dice' ? '🎲' : 
                               game.gameType === 'crash' ? '💥' : '🎮'}
                            </span>
                            <span className="text-sm font-medium text-gray-900 capitalize">{game.gameType}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{game.totalGames.toLocaleString()}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatCurrency(game.totalBets)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatCurrency(game.totalWins)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600">{formatCurrency(game.revenue)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatCurrency(game.averageBet)}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            game.houseEdge > 5 ? 'bg-green-100 text-green-800' :
                            game.houseEdge > 2 ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {game.houseEdge.toFixed(2)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900">User Activity Analysis</h2>
            
            {activityHeatmap ? (
              <div className="space-y-6">
                {/* Activity by Type */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Activity by Type</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {activityHeatmap.activityByType.map((activity) => (
                      <div key={activity.activityType} className="bg-gray-50 rounded-lg p-4">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600">{activity._count.id.toLocaleString()}</div>
                          <div className="text-sm text-gray-600 capitalize">{activity.activityType.replace('_', ' ')}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hourly Distribution */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Hourly Activity Distribution</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-12 gap-2">
                      {Array.from({ length: 24 }, (_, i) => {
                        const hourData = activityHeatmap.hourlyDistribution.find(h => parseInt(h.hour) === i)
                        const count = hourData?.count || 0
                        const maxCount = Math.max(...activityHeatmap.hourlyDistribution.map(h => h.count))
                        const intensity = maxCount > 0 ? count / maxCount : 0
                        
                        return (
                          <div key={i} className="text-center">
                            <div 
                              className={`h-8 rounded mb-1 ${
                                intensity > 0.7 ? 'bg-blue-600' :
                                intensity > 0.4 ? 'bg-blue-400' :
                                intensity > 0.1 ? 'bg-blue-200' :
                                'bg-gray-200'
                              }`}
                              title={`${i}:00 - ${count} activities`}
                            ></div>
                            <div className="text-xs text-gray-600">{i}</div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Daily Distribution */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Daily Activity Trend</h3>
                  <div className="space-y-2">
                    {activityHeatmap.dailyDistribution.slice(-7).map((day, index) => {
                      const maxCount = Math.max(...activityHeatmap.dailyDistribution.map(d => d.count))
                      const width = maxCount > 0 ? (day.count / maxCount) * 100 : 0
                      
                      return (
                        <div key={index} className="flex items-center space-x-3">
                          <div className="w-24 text-xs text-gray-600">
                            {new Date(day.date).toLocaleDateString()}
                          </div>
                          <div className="flex-1 bg-gray-200 rounded-full h-4 relative">
                            <div
                              className="bg-blue-500 h-4 rounded-full transition-all duration-300"
                              style={{ width: `${width}%` }}
                            ></div>
                          </div>
                          <div className="w-16 text-xs text-gray-900 text-right">
                            {day.count.toLocaleString()}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="text-gray-400 text-6xl mb-4">📈</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Activity Data</h3>
                <p className="text-gray-500">No user activity data available for the selected period.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'financial' && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900">Financial Reports & Projections</h2>
            
            {financialReport ? (
              <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {formatCurrency(financialReport.summary.avgDailyRevenue)}
                      </div>
                      <div className="text-sm text-gray-600">Avg Daily Revenue</div>
                    </div>
                  </div>
                  
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {formatCurrency(financialReport.summary.avgDailyDeposits)}
                      </div>
                      <div className="text-sm text-gray-600">Avg Daily Deposits</div>
                    </div>
                  </div>
                  
                  <div className="bg-purple-50 rounded-lg p-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-600">
                        {formatCurrency(financialReport.summary.projectedMonthlyRevenue)}
                      </div>
                      <div className="text-sm text-gray-600">Projected Monthly Revenue</div>
                    </div>
                  </div>
                  
                  <div className="bg-orange-50 rounded-lg p-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600">
                        {formatCurrency(financialReport.summary.projectedMonthlyProfit)}
                      </div>
                      <div className="text-sm text-gray-600">Projected Monthly Profit</div>
                    </div>
                  </div>
                </div>

                {/* Historical vs Projected Chart */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Revenue Trend & Projections</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="space-y-2">
                      {/* Historical Data */}
                      {financialReport.historicalData.slice(-14).map((day, index) => {
                        const maxRevenue = Math.max(
                          ...financialReport.historicalData.map(d => d.revenue),
                          ...financialReport.projections.slice(0, 14).map(p => p.projectedRevenue)
                        )
                        const width = maxRevenue > 0 ? (day.revenue / maxRevenue) * 100 : 0
                        
                        return (
                          <div key={index} className="flex items-center space-x-3">
                            <div className="w-24 text-xs text-gray-600">
                              {new Date(day.date).toLocaleDateString()}
                            </div>
                            <div className="flex-1 bg-gray-200 rounded-full h-4 relative">
                              <div
                                className="bg-green-500 h-4 rounded-full transition-all duration-300"
                                style={{ width: `${width}%` }}
                              ></div>
                            </div>
                            <div className="w-20 text-xs text-gray-900 text-right">
                              {formatCurrency(day.revenue)}
                            </div>
                            <div className="w-16 text-xs text-gray-500">Historical</div>
                          </div>
                        )
                      })}
                      
                      {/* Projected Data */}
                      {financialReport.projections.slice(0, 14).map((projection, index) => {
                        const maxRevenue = Math.max(
                          ...financialReport.historicalData.map(d => d.revenue),
                          ...financialReport.projections.slice(0, 14).map(p => p.projectedRevenue)
                        )
                        const width = maxRevenue > 0 ? (projection.projectedRevenue / maxRevenue) * 100 : 0
                        
                        return (
                          <div key={index} className="flex items-center space-x-3">
                            <div className="w-24 text-xs text-gray-600">
                              {new Date(projection.date).toLocaleDateString()}
                            </div>
                            <div className="flex-1 bg-gray-200 rounded-full h-4 relative">
                              <div
                                className="bg-blue-400 h-4 rounded-full transition-all duration-300 opacity-70"
                                style={{ width: `${width}%` }}
                              ></div>
                            </div>
                            <div className="w-20 text-xs text-gray-900 text-right">
                              {formatCurrency(projection.projectedRevenue)}
                            </div>
                            <div className="w-16 text-xs text-blue-600">
                              {(projection.confidence * 100).toFixed(0)}%
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="text-gray-400 text-6xl mb-4">📋</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Financial Data</h3>
                <p className="text-gray-500">No financial data available for analysis.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'risk' && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900">Risk Analysis & Fraud Detection</h2>
            
            {/* Risk Summary */}
            {riskSummary.length > 0 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Risk Summary</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {riskSummary.map((risk, index) => (
                    <div key={index} className={`rounded-lg p-4 ${
                      risk.severity === 'HIGH' ? 'bg-red-50 border border-red-200' :
                      risk.severity === 'MEDIUM' ? 'bg-yellow-50 border border-yellow-200' :
                      'bg-blue-50 border border-blue-200'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className={`text-sm font-medium ${
                            risk.severity === 'HIGH' ? 'text-red-800' :
                            risk.severity === 'MEDIUM' ? 'text-yellow-800' :
                            'text-blue-800'
                          }`}>
                            {risk.eventType.replace('_', ' ')}
                          </div>
                          <div className={`text-xs ${
                            risk.severity === 'HIGH' ? 'text-red-600' :
                            risk.severity === 'MEDIUM' ? 'text-yellow-600' :
                            'text-blue-600'
                          }`}>
                            {risk.severity} Risk
                          </div>
                        </div>
                        <div className={`text-2xl font-bold ${
                          risk.severity === 'HIGH' ? 'text-red-600' :
                          risk.severity === 'MEDIUM' ? 'text-yellow-600' :
                          'text-blue-600'
                        }`}>
                          {risk._count.id}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Risk Events */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Risk Events</h3>
              {riskEvents.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-400 text-6xl mb-4">🛡️</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Risk Events</h3>
                  <p className="text-gray-500">No risk events detected recently. System is secure.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {riskEvents.map((event) => (
                    <div key={event.id} className={`border rounded-lg p-4 ${
                      event.severity === 'HIGH' ? 'border-red-200 bg-red-50' :
                      event.severity === 'MEDIUM' ? 'border-yellow-200 bg-yellow-50' :
                      'border-blue-200 bg-blue-50'
                    }`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              event.severity === 'HIGH' ? 'bg-red-100 text-red-800' :
                              event.severity === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                              {event.severity}
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {event.eventType.replace('_', ' ')}
                            </span>
                            {event.isResolved && (
                              <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                                Resolved
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-700 mb-2">{event.description}</p>
                          <div className="flex items-center space-x-4 text-xs text-gray-500">
                            <span>User: {event.user.username}</span>
                            <span>Date: {new Date(event.createdAt).toLocaleDateString()}</span>
                            {event.resolver && (
                              <span>Resolved by: {event.resolver.username}</span>
                            )}
                          </div>
                        </div>
                        {!event.isResolved && (
                          <button
                            onClick={() => {
                              const resolution = prompt('Enter resolution notes:')
                              if (resolution) {
                                resolveRiskEvent(event.id, resolution)
                              }
                            }}
                            className="ml-4 px-3 py-1 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Export Options */}
        <div className="border-t border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Export Data</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
              <div className="text-center">
                <span className="text-2xl mb-2 block">📊</span>
                <span className="text-sm font-medium text-gray-700">Export Revenue Report</span>
              </div>
            </button>
            
            <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
              <div className="text-center">
                <span className="text-2xl mb-2 block">👥</span>
                <span className="text-sm font-medium text-gray-700">Export User Data</span>
              </div>
            </button>
            
            <button className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-colors">
              <div className="text-center">
                <span className="text-2xl mb-2 block">🎮</span>
                <span className="text-sm font-medium text-gray-700">Export Game Stats</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
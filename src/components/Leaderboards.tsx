import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../auth/useAuth'
import { io, Socket } from 'socket.io-client'
import { api } from '../api'

interface LeaderboardEntry {
  id: string
  username: string
  score: number
  rank: number
  change: number // Position change from last period
  avatar?: string
  isCurrentUser?: boolean
  gamesPlayed: number
  winRate: number
  biggestWin: number
  totalWagered: number
  highestMultiplier: number
  category: string
}

interface GameStats {
  totalWinnings: number
  gamesPlayed: number
  winRate: number
  biggestWin: number
  currentStreak: number
}

interface LeaderboardsProps {
  className?: string
}

export default function Leaderboards({ className = '' }: LeaderboardsProps) {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<'overall' | 'slots' | 'blackjack' | 'roulette' | 'poker' | 'dice' | 'crash'>('overall')
  const [timePeriod, setTimePeriod] = useState<'daily' | 'weekly' | 'monthly' | 'alltime'>('weekly')
  const [category, setCategory] = useState<'winnings' | 'biggest_win' | 'multiplier' | 'games_played' | 'total_wagered'>('winnings')
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [userStats, setUserStats] = useState<GameStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [isConnected, setIsConnected] = useState(false)
  const [showAchievement, setShowAchievement] = useState<any>(null)
  const socketRef = useRef<Socket | null>(null)

  const tabs = [
    { id: 'overall', name: 'Overall', icon: '🏆' },
    { id: 'slots', name: 'Slots', icon: '🎰' },
    { id: 'blackjack', name: 'Blackjack', icon: '🃏' },
    { id: 'roulette', name: 'Roulette', icon: '🎲' },
    { id: 'poker', name: 'Poker', icon: '♠️' },
    { id: 'dice', name: 'Dice', icon: '🎯' },
    { id: 'crash', name: 'Crash', icon: '🚀' }
  ]

  const timePeriods = [
    { id: 'daily', name: 'Today' },
    { id: 'weekly', name: 'This Week' },
    { id: 'monthly', name: 'This Month' },
    { id: 'alltime', name: 'All Time' }
  ]

  const categories = [
    { id: 'winnings', name: 'Total Winnings', icon: '💰' },
    { id: 'biggest_win', name: 'Biggest Win', icon: '🎯' },
    { id: 'multiplier', name: 'Highest Multiplier', icon: '📈' },
    { id: 'games_played', name: 'Games Played', icon: '🎮' },
    { id: 'total_wagered', name: 'Total Wagered', icon: '💸' }
  ]

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!user) return

    const connectWebSocket = () => {
      try {
        const socket = io('http://localhost:4000', {
          path: '/leaderboard-socket',
          auth: {
            token: localStorage.getItem('token')
          }
        })

        socketRef.current = socket

        socket.on('connect', () => {
          console.log('Connected to leaderboard server')
          setIsConnected(true)
        })

        socket.on('authenticated', (data) => {
          console.log('Leaderboard authenticated:', data)
          // Subscribe to current leaderboard
          socket.emit('subscribe_leaderboard', {
            gameType: activeTab === 'overall' ? 'overall' : activeTab.toUpperCase(),
            timePeriod
          })
        })

        socket.on('auth_error', (error) => {
          console.error('Leaderboard authentication error:', error)
          setIsConnected(false)
        })

        socket.on('leaderboard_update', (data) => {
          console.log('Leaderboard update received:', data)
          setLeaderboard(data.data || [])
          setLoading(false)
        })

        socket.on('global_achievement', (achievement) => {
          console.log('Global achievement:', achievement)
          // Show global achievements as notifications
          setShowAchievement(achievement)
          setTimeout(() => setShowAchievement(null), 3000)
        })

        socket.on('disconnect', () => {
          console.log('Disconnected from leaderboard server')
          setIsConnected(false)
        })

        // Authenticate with the server
        const token = localStorage.getItem('token')
        if (token) {
          socket.emit('authenticate', token)
        }

        return () => {
          socket.disconnect()
        }
      } catch (error) {
        console.error('Leaderboard WebSocket connection error:', error)
        setIsConnected(false)
      }
    }

    const cleanup = connectWebSocket()
    return cleanup
  }, [user])

  // Fetch initial data and handle tab/period/category changes
  useEffect(() => {
    const fetchData = async () => {
      if (!user) return

      setLoading(true)
      
      try {
        // Fetch leaderboard data
        const gameType = activeTab === 'overall' ? 'overall' : activeTab.toUpperCase()
        const leaderboardResponse = await api(`/api/leaderboard/leaderboard?gameType=${gameType}&timePeriod=${timePeriod}&category=${category}`)
        setLeaderboard(leaderboardResponse.leaderboard || [])

        // Fetch user stats
        const statsResponse = await api(`/api/leaderboard/user-stats?gameType=${gameType}&timePeriod=${timePeriod}`)
        setUserStats(statsResponse.userStats || null)

        // Subscribe to WebSocket updates for new tab/period/category
        if (socketRef.current && isConnected) {
          socketRef.current.emit('subscribe_leaderboard', {
            gameType,
            timePeriod,
            category
          })
        }
      } catch (error) {
        console.error('Error fetching leaderboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [activeTab, timePeriod, category, user, isConnected])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount / 100)
  }

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(1)}%`
  }

  const formatScore = (score: number, category: string) => {
    switch (category) {
      case 'winnings':
      case 'biggest_win':
      case 'total_wagered':
        return formatCurrency(score)
      case 'multiplier':
        return `${score.toFixed(2)}x`
      case 'games_played':
        return score.toLocaleString()
      default:
        return formatCurrency(score)
    }
  }

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return '🥇'
      case 2: return '🥈'
      case 3: return '🥉'
      default: return `#${rank}`
    }
  }

  const getChangeIcon = (change: number) => {
    if (change > 0) return <span className="text-green-400">↗ +{change}</span>
    if (change < 0) return <span className="text-red-400">↘ {change}</span>
    return <span className="text-gray-400">→ 0</span>
  }

  const getUserColor = (username: string) => {
    const colors = [
      'from-blue-400 to-blue-600',
      'from-green-400 to-green-600',
      'from-yellow-400 to-yellow-600',
      'from-purple-400 to-purple-600',
      'from-pink-400 to-pink-600',
      'from-indigo-400 to-indigo-600'
    ]
    const hash = username.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0)
      return a & a
    }, 0)
    return colors[Math.abs(hash) % colors.length]
  }

  return (
    <div className={`glass-effect rounded-lg overflow-hidden ${className}`}>
      {/* Achievement Notification */}
      {showAchievement && (
        <div className="fixed top-4 right-4 z-50 bg-gradient-to-r from-yellow-500 to-orange-500 text-white p-4 rounded-lg shadow-lg animate-bounce">
          <div className="flex items-center space-x-3">
            <div className="text-2xl">🏆</div>
            <div>
              <div className="font-bold">{showAchievement.title}</div>
              <div className="text-sm opacity-90">{showAchievement.description}</div>
              {showAchievement.reward && (
                <div className="text-xs mt-1">Reward: {formatCurrency(showAchievement.reward)}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-4 sm:p-6 border-b border-gray-600">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div className="flex items-center space-x-3">
            <h2 className="text-xl sm:text-2xl font-bold text-gold">🏆 Leaderboards</h2>
            {/* Connection Status */}
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} 
                 title={isConnected ? 'Connected to live updates' : 'Disconnected from live updates'} />
          </div>
          <div className="flex items-center space-x-2 flex-wrap gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className="glass-effect px-2 py-1 rounded text-xs sm:text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-gold min-w-0 flex-shrink"
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id} className="bg-gray-800">
                  {cat.icon} {cat.name}
                </option>
              ))}
            </select>
            <select
              value={timePeriod}
              onChange={(e) => setTimePeriod(e.target.value as any)}
              className="glass-effect px-2 py-1 rounded text-xs sm:text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-gold min-w-0 flex-shrink"
            >
              {timePeriods.map(period => (
                <option key={period.id} value={period.id} className="bg-gray-800">
                  {period.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Game Tabs */}
        <div className="flex flex-wrap gap-1 sm:gap-2">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-2 sm:px-4 py-1 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'glass-gold text-black'
                  : 'glass-effect text-gray-300 hover:text-gold'
              }`}
            >
              <span className="mr-2">{tab.icon}</span>
              {tab.name}
            </button>
          ))}
        </div>
      </div>

      {/* User Stats */}
      {user && userStats && (
        <div className="p-4 sm:p-6 border-b border-gray-600">
          <h3 className="text-base sm:text-lg font-semibold text-gray-200 mb-3 sm:mb-4">Your Stats</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4">
            <div className="glass-effect p-2 sm:p-3 rounded-lg text-center">
              <div className="text-lg sm:text-2xl font-bold text-gold">{formatCurrency(userStats.totalWinnings)}</div>
              <div className="text-xs text-gray-400">Total Winnings</div>
            </div>
            <div className="glass-effect p-2 sm:p-3 rounded-lg text-center">
              <div className="text-lg sm:text-2xl font-bold text-blue-400">{userStats.gamesPlayed}</div>
              <div className="text-xs text-gray-400">Games Played</div>
            </div>
            <div className="glass-effect p-2 sm:p-3 rounded-lg text-center">
              <div className="text-lg sm:text-2xl font-bold text-green-400">{formatPercentage(userStats.winRate)}</div>
              <div className="text-xs text-gray-400">Win Rate</div>
            </div>
            <div className="glass-effect p-2 sm:p-3 rounded-lg text-center">
              <div className="text-lg sm:text-2xl font-bold text-purple-400">{formatCurrency(userStats.biggestWin)}</div>
              <div className="text-xs text-gray-400">Biggest Win</div>
            </div>
            <div className="glass-effect p-2 sm:p-3 rounded-lg text-center">
              <div className="text-lg sm:text-2xl font-bold text-orange-400">{userStats.currentStreak}</div>
              <div className="text-xs text-gray-400">Current Streak</div>
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard */}
      <div className="p-4 sm:p-6">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gold"></div>
          </div>
        ) : (
          <div className="space-y-3">
            {leaderboard.map((entry) => (
              <div
                key={entry.id}
                className={`flex items-center space-x-4 p-4 rounded-lg transition-all hover:scale-[1.02] ${
                  entry.isCurrentUser
                    ? 'glass-gold text-black'
                    : 'glass-effect hover:glass-gold hover:text-black'
                }`}
              >
                {/* Rank */}
                <div className="flex items-center justify-center w-12 h-12 text-2xl font-bold">
                  {getRankIcon(entry.rank)}
                </div>

                {/* Avatar */}
                <div className={`w-10 h-10 rounded-full bg-gradient-to-r ${getUserColor(entry.username)} flex items-center justify-center text-white font-bold`}>
                  {entry.username.charAt(0).toUpperCase()}
                </div>

                {/* User Info */}
                <div className="flex-1">
                  <div className="font-semibold">{entry.username}</div>
                  <div className="text-sm opacity-75">
                    {formatScore(entry.score, category)} • {getChangeIcon(entry.change)}
                  </div>
                </div>

                {/* Achievement Badge */}
                {entry.rank <= 3 && (
                  <div className="px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-gold to-orange text-black">
                    TOP {entry.rank}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Load More */}
        {!loading && leaderboard.length >= 10 && (
          <div className="text-center mt-6">
            <button className="px-6 py-2 glass-effect hover:glass-gold text-gray-300 hover:text-black rounded-lg transition-all">
              Load More
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
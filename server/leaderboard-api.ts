import { Router } from 'express'
import { PrismaClient, GameType } from '@prisma/client'
import { authenticateUser } from './admin-middleware'
import rateLimit from 'express-rate-limit'

const router = Router()
const prisma = new PrismaClient()

// Simple in-memory cache for leaderboard data
const leaderboardCache = new Map<string, { data: any, timestamp: number }>()
const CACHE_DURATION = 30 * 1000 // 30 seconds

// Rate limiting for leaderboard endpoints
const leaderboardRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // limit each IP to 20 requests per minute
  message: { error: 'Too many leaderboard requests, please slow down' },
  standardHeaders: true,
  legacyHeaders: false,
})

// Apply rate limiting and authentication middleware to all routes
router.use(leaderboardRateLimit)
router.use(authenticateUser)

interface LeaderboardEntry {
  id: number
  username: string
  score: number
  rank: number
  change: number
  avatar?: string
  isCurrentUser?: boolean
  gamesPlayed: number
  winRate: number
  biggestWin: number
  totalWagered: number
  highestMultiplier: number
  category: string
}

interface UserStats {
  totalWinnings: number
  gamesPlayed: number
  winRate: number
  biggestWin: number
  currentStreak: number
}

// Get leaderboard data
router.get('/leaderboard', async (req, res) => {
  try {
    const gameType = req.query.gameType as GameType | 'overall'
    const timePeriod = req.query.timePeriod as 'daily' | 'weekly' | 'monthly' | 'alltime'
    const category = req.query.category as 'winnings' | 'biggest_win' | 'multiplier' | 'games_played' | 'total_wagered' || 'winnings'
    const limit = parseInt(req.query.limit as string) || 50
    const userId = (req as any).user?.id

    // Create cache key
    const cacheKey = `leaderboard:${gameType}:${timePeriod}:${category}:${limit}`
    
    // Check cache first
    const cached = leaderboardCache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      // Update isCurrentUser flag for cached data
      const leaderboard = cached.data.map((entry: any) => ({
        ...entry,
        isCurrentUser: userId === entry.id
      }))
      return res.json({ leaderboard })
    }

    // Calculate date range based on time period
    let dateFilter: any = {}
    const now = new Date()
    
    switch (timePeriod) {
      case 'daily':
        dateFilter = {
          createdAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate())
          }
        }
        break
      case 'weekly':
        const weekStart = new Date(now)
        weekStart.setDate(now.getDate() - now.getDay())
        weekStart.setHours(0, 0, 0, 0)
        dateFilter = {
          createdAt: { gte: weekStart }
        }
        break
      case 'monthly':
        dateFilter = {
          createdAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), 1)
          }
        }
        break
      case 'alltime':
      default:
        // No date filter for all time
        break
    }

    // Build where clause
    const whereClause: any = { ...dateFilter }
    if (gameType !== 'overall') {
      whereClause.gameType = gameType
    }

    // Get aggregated user statistics based on category
    let userStats: any

    switch (category) {
      case 'biggest_win':
        userStats = await prisma.gameHistory.groupBy({
          by: ['userId'],
          where: whereClause,
          _sum: { winAmount: true, betAmount: true },
          _count: { id: true },
          _max: { winAmount: true, multiplier: true },
          orderBy: { _max: { winAmount: 'desc' } },
          take: limit
        })
        break
      case 'multiplier':
        userStats = await prisma.gameHistory.groupBy({
          by: ['userId'],
          where: whereClause,
          _sum: { winAmount: true, betAmount: true },
          _count: { id: true },
          _max: { winAmount: true, multiplier: true },
          orderBy: { _max: { multiplier: 'desc' } },
          take: limit
        })
        break
      case 'games_played':
        userStats = await prisma.gameHistory.groupBy({
          by: ['userId'],
          where: whereClause,
          _sum: { winAmount: true, betAmount: true },
          _count: { id: true },
          _max: { winAmount: true, multiplier: true },
          orderBy: { _count: { id: 'desc' } },
          take: limit
        })
        break
      case 'total_wagered':
        userStats = await prisma.gameHistory.groupBy({
          by: ['userId'],
          where: whereClause,
          _sum: { winAmount: true, betAmount: true },
          _count: { id: true },
          _max: { winAmount: true, multiplier: true },
          orderBy: { _sum: { betAmount: 'desc' } },
          take: limit
        })
        break
      case 'winnings':
      default:
        userStats = await prisma.gameHistory.groupBy({
          by: ['userId'],
          where: whereClause,
          _sum: { winAmount: true, betAmount: true },
          _count: { id: true },
          _max: { winAmount: true, multiplier: true },
          orderBy: { _sum: { winAmount: 'desc' } },
          take: limit
        })
        break
    }

    // Get all user IDs for batch operations
    const userIds = userStats.map((stat: any) => stat.userId)
    
    // Batch fetch user details to avoid N+1 queries
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, username: true }
    })
    
    // Create a map for quick user lookup
    const userMap = new Map(users.map(user => [user.id, user]))
    
    // Batch calculate win counts for all users to avoid N+1 queries
    const winCounts = await prisma.gameHistory.groupBy({
      by: ['userId'],
      where: {
        ...whereClause,
        userId: { in: userIds },
        isWin: true
      },
      _count: { id: true }
    })
    
    // Create a map for quick win count lookup
    const winCountMap = new Map(winCounts.map(wc => [wc.userId, wc._count.id]))

    // Build leaderboard data efficiently
    const leaderboardData = userStats.map((stat: any, index: number) => {
      const user = userMap.get(stat.userId)
      if (!user) return null

      const totalWinnings = stat._sum.winAmount || 0
      const totalWagered = stat._sum.betAmount || 0
      const gamesPlayed = stat._count.id
      const wins = winCountMap.get(stat.userId) || 0
      const winRate = gamesPlayed > 0 ? wins / gamesPlayed : 0
      const biggestWin = stat._max.winAmount || 0
      const highestMultiplier = stat._max.multiplier || 0

      // Calculate score based on category
      let score: number
      switch (category) {
        case 'biggest_win':
          score = biggestWin
          break
        case 'multiplier':
          score = highestMultiplier
          break
        case 'games_played':
          score = gamesPlayed
          break
        case 'total_wagered':
          score = totalWagered
          break
        case 'winnings':
        default:
          score = totalWinnings
          break
      }

      return {
        id: user.id,
        username: user.username,
        score,
        rank: index + 1,
        change: 0, // TODO: Calculate rank change from previous period
        isCurrentUser: userId === user.id,
        gamesPlayed,
        winRate,
        biggestWin,
        totalWagered,
        highestMultiplier,
        category
      }
    })

    // Filter out null entries
    const leaderboard = leaderboardData.filter((entry: any) => entry !== null) as LeaderboardEntry[]

    // Cache the result (without isCurrentUser flag)
    const cacheData = leaderboard.map(entry => ({ ...entry, isCurrentUser: false }))
    leaderboardCache.set(cacheKey, { data: cacheData, timestamp: Date.now() })

    res.json({ leaderboard })
  } catch (error) {
    console.error('Leaderboard API error:', error)
    res.status(500).json({ error: 'Failed to fetch leaderboard data' })
  }
})

// Get user statistics
router.get('/user-stats', async (req, res) => {
  try {
    const userId = (req as any).user?.id
    const gameType = req.query.gameType as GameType | 'overall'
    const timePeriod = req.query.timePeriod as 'daily' | 'weekly' | 'monthly' | 'alltime'

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' })
    }

    // Calculate date range
    let dateFilter: any = {}
    const now = new Date()
    
    switch (timePeriod) {
      case 'daily':
        dateFilter = {
          createdAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate())
          }
        }
        break
      case 'weekly':
        const weekStart = new Date(now)
        weekStart.setDate(now.getDate() - now.getDay())
        weekStart.setHours(0, 0, 0, 0)
        dateFilter = {
          createdAt: { gte: weekStart }
        }
        break
      case 'monthly':
        dateFilter = {
          createdAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), 1)
          }
        }
        break
      case 'alltime':
      default:
        break
    }

    const whereClause: any = {
      userId,
      ...dateFilter
    }
    if (gameType !== 'overall') {
      whereClause.gameType = gameType
    }

    // Get user statistics
    const [totalStats, winCount, biggestWin, recentGames] = await Promise.all([
      prisma.gameHistory.aggregate({
        where: whereClause,
        _sum: {
          winAmount: true,
          betAmount: true
        },
        _count: {
          id: true
        }
      }),
      prisma.gameHistory.count({
        where: {
          ...whereClause,
          isWin: true
        }
      }),
      prisma.gameHistory.findFirst({
        where: whereClause,
        orderBy: { winAmount: 'desc' },
        select: { winAmount: true }
      }),
      prisma.gameHistory.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { isWin: true }
      })
    ])

    // Calculate current streak
    let currentStreak = 0
    for (const game of recentGames) {
      if (game.isWin) {
        currentStreak++
      } else {
        break
      }
    }

    const totalWinnings = totalStats._sum.winAmount || 0
    const gamesPlayed = totalStats._count.id
    const winRate = gamesPlayed > 0 ? winCount / gamesPlayed : 0

    const userStats: UserStats = {
      totalWinnings,
      gamesPlayed,
      winRate,
      biggestWin: biggestWin?.winAmount || 0,
      currentStreak
    }

    res.json({ userStats })
  } catch (error) {
    console.error('User stats API error:', error)
    res.status(500).json({ error: 'Failed to fetch user statistics' })
  }
})

// Get recent achievements (for notifications)
router.get('/achievements', async (req, res) => {
  try {
    const userId = (req as any).user?.id
    
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' })
    }

    // Get recent big wins and achievements
    const recentBigWins = await prisma.gameHistory.findMany({
      where: {
        userId,
        isWin: true,
        winAmount: { gte: 10000 }, // $100+ wins
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        user: {
          select: { username: true }
        }
      }
    })

    // Check for milestone achievements
    const totalStats = await prisma.gameHistory.aggregate({
      where: { userId },
      _sum: { winAmount: true },
      _count: { id: true }
    })

    const achievements = []

    // Games played milestones
    const gamesPlayed = totalStats._count.id
    if (gamesPlayed === 100 || gamesPlayed === 500 || gamesPlayed === 1000) {
      achievements.push({
        type: 'milestone',
        title: `${gamesPlayed} Games Played!`,
        description: `You've played ${gamesPlayed} games total`,
        icon: '🎮'
      })
    }

    // Winnings milestones
    const totalWinnings = totalStats._sum.winAmount || 0
    if (totalWinnings >= 100000 && totalWinnings < 110000) { // $1000 milestone
      achievements.push({
        type: 'milestone',
        title: 'High Roller!',
        description: 'You\'ve won over $1,000 total',
        icon: '💰'
      })
    }

    res.json({ 
      achievements,
      recentBigWins: recentBigWins.map(win => ({
        amount: win.winAmount,
        gameType: win.gameType,
        timestamp: win.createdAt,
        multiplier: win.multiplier
      }))
    })
  } catch (error) {
    console.error('Achievements API error:', error)
    res.status(500).json({ error: 'Failed to fetch achievements' })
  }
})

export default router
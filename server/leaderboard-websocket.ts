import { Server as SocketIOServer } from 'socket.io'
import { Server as HTTPServer } from 'http'
import jwt from 'jsonwebtoken'
import { PrismaClient, GameType } from '@prisma/client'

const prisma = new PrismaClient()

interface LeaderboardUser {
  id: number
  username: string
  socketId: string
}

interface Achievement {
  type: 'milestone' | 'big_win' | 'streak' | 'rank_change'
  title: string
  description: string
  icon: string
  userId: number
  username: string
  timestamp: Date
}

export class LeaderboardServer {
  private io: SocketIOServer
  private connectedUsers: Map<number, LeaderboardUser> = new Map()
  private leaderboardCache: Map<string, any> = new Map()
  private updateInterval: NodeJS.Timeout | null = null

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
      },
      path: '/leaderboard-socket'
    })

    this.setupEventHandlers()
    this.startPeriodicUpdates()
  }

  private setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log('Leaderboard client connected:', socket.id)

      // Handle authentication
      socket.on('authenticate', async (token: string) => {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any
          const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: { id: true, username: true, isActive: true }
          })

          if (!user || !user.isActive || !user.username) {
            socket.emit('auth_error', { message: 'Invalid user' })
            return
          }

          // Store user connection
          this.connectedUsers.set(user.id, {
            id: user.id,
            username: user.username || `User${user.id}`,
            socketId: socket.id
          })

          socket.emit('authenticated', { 
            userId: user.id, 
            username: user.username 
          })

          console.log(`Leaderboard user authenticated: ${user.username}`)
        } catch (error) {
          console.error('Leaderboard authentication error:', error)
          socket.emit('auth_error', { message: 'Authentication failed' })
        }
      })

      // Handle leaderboard subscription
      socket.on('subscribe_leaderboard', async (data: { 
        gameType: GameType | 'overall', 
        timePeriod: 'daily' | 'weekly' | 'monthly' | 'alltime',
        category?: string
      }) => {
        const category = data.category || 'winnings'
        const cacheKey = `${data.gameType}-${data.timePeriod}-${category}`
        
        // Send cached data immediately if available
        if (this.leaderboardCache.has(cacheKey)) {
          socket.emit('leaderboard_update', {
            gameType: data.gameType,
            timePeriod: data.timePeriod,
            category,
            data: this.leaderboardCache.get(cacheKey)
          })
        } else {
          // Fetch and send fresh data
          const leaderboardData = await this.fetchLeaderboardData(data.gameType, data.timePeriod, category)
          this.leaderboardCache.set(cacheKey, leaderboardData)
          socket.emit('leaderboard_update', {
            gameType: data.gameType,
            timePeriod: data.timePeriod,
            category,
            data: leaderboardData
          })
        }

        // Join room for updates
        socket.join(`leaderboard-${cacheKey}`)
      })

      // Handle unsubscribe
      socket.on('unsubscribe_leaderboard', (data: { 
        gameType: GameType | 'overall', 
        timePeriod: 'daily' | 'weekly' | 'monthly' | 'alltime',
        category?: string
      }) => {
        const category = data.category || 'winnings'
        const cacheKey = `${data.gameType}-${data.timePeriod}-${category}`
        socket.leave(`leaderboard-${cacheKey}`)
      })

      // Handle disconnect
      socket.on('disconnect', () => {
        // Remove user from connected users
        for (const [userId, user] of this.connectedUsers.entries()) {
          if (user.socketId === socket.id) {
            this.connectedUsers.delete(userId)
            break
          }
        }
        console.log('Leaderboard client disconnected:', socket.id)
      })
    })
  }

  private async fetchLeaderboardData(gameType: GameType | 'overall', timePeriod: string, category: string = 'winnings') {
    try {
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

      const whereClause: any = { ...dateFilter }
      if (gameType !== 'overall') {
        whereClause.gameType = gameType
      }

      // Get top 50 users based on category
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
            take: 50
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
            take: 50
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
            take: 50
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
            take: 50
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
            take: 50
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
      const leaderboard = userStats.map((stat: any, index: number) => {
        const user = userMap.get(stat.userId)
        if (!user || !user.username) return null

        const wins = winCountMap.get(stat.userId) || 0

        // Calculate score based on category
        let score: number
        switch (category) {
          case 'biggest_win':
            score = stat._max.winAmount || 0
            break
          case 'multiplier':
            score = stat._max.multiplier || 0
            break
          case 'games_played':
            score = stat._count.id
            break
          case 'total_wagered':
            score = stat._sum.betAmount || 0
            break
          case 'winnings':
          default:
            score = stat._sum.winAmount || 0
            break
        }

        return {
          id: user.id,
          username: user.username,
          score,
          rank: index + 1,
          change: 0,
          gamesPlayed: stat._count.id,
          winRate: stat._count.id > 0 ? wins / stat._count.id : 0,
          biggestWin: stat._max.winAmount || 0,
          totalWagered: stat._sum.betAmount || 0,
          highestMultiplier: stat._max.multiplier || 0,
          category
        }
      })

      return leaderboard.filter((entry: any) => entry !== null)
    } catch (error) {
      console.error('Error fetching leaderboard data:', error)
      return []
    }
  }

  private startPeriodicUpdates() {
    // Update leaderboards every 30 seconds
    this.updateInterval = setInterval(async () => {
      await this.updateAllLeaderboards()
    }, 30000)
  }

  private async updateAllLeaderboards() {
    const gameTypes = ['overall', 'SLOTS', 'DICE', 'CRASH', 'BLACKJACK', 'ROULETTE', 'POKER']
    const timePeriods = ['daily', 'weekly', 'monthly', 'alltime']

    for (const gameType of gameTypes) {
      for (const timePeriod of timePeriods) {
        const cacheKey = `${gameType}-${timePeriod}`
        const roomName = `leaderboard-${cacheKey}`
        
        // Only update if there are subscribers
        const room = this.io.sockets.adapter.rooms.get(roomName)
        if (room && room.size > 0) {
          const leaderboardData = await this.fetchLeaderboardData(gameType as any, timePeriod)
          this.leaderboardCache.set(cacheKey, leaderboardData)
          
          this.io.to(roomName).emit('leaderboard_update', {
            gameType,
            timePeriod,
            data: leaderboardData
          })
        }
      }
    }
  }

  // Method to be called when a game is completed
  public async onGameCompleted(userId: number, gameData: {
    gameType: GameType
    betAmount: number
    winAmount: number
    isWin: boolean
    multiplier: number
  }) {
    try {
      // Check for achievements
      const achievements = await this.checkAchievements(userId, gameData)
      
      // Send achievements to user if any
      if (achievements.length > 0) {
        const user = this.connectedUsers.get(userId)
        if (user) {
          const socket = this.io.sockets.sockets.get(user.socketId)
          if (socket) {
            socket.emit('achievements', achievements)
          }
        }

        // Broadcast big wins to all users
        for (const achievement of achievements) {
          if (achievement.type === 'big_win') {
            this.io.emit('global_achievement', achievement)
          }
        }
      }

      // Trigger leaderboard updates for relevant categories
      setTimeout(() => {
        this.updateRelevantLeaderboards(gameData.gameType)
      }, 1000)
    } catch (error) {
      console.error('Error processing game completion:', error)
    }
  }

  private async checkAchievements(userId: number, gameData: any): Promise<Achievement[]> {
    const achievements: Achievement[] = []
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true }
    })

    if (!user || !user.username) return achievements

    const username = user.username || `User${userId}`

    // Check for big win achievement
    if (gameData.winAmount >= 10000) { // $100+ win
      achievements.push({
        type: 'big_win',
        title: 'Big Win!',
        description: `${username} won $${(gameData.winAmount / 100).toFixed(2)}!`,
        icon: '💰',
        userId,
        username,
        timestamp: new Date()
      })
    }

    // Check for high multiplier
    if (gameData.multiplier >= 10) {
      achievements.push({
        type: 'big_win',
        title: 'High Multiplier!',
        description: `${username} hit a ${gameData.multiplier}x multiplier!`,
        icon: '🚀',
        userId,
        username,
        timestamp: new Date()
      })
    }

    // Check for milestone achievements
    const totalStats = await prisma.gameHistory.aggregate({
      where: { userId },
      _count: { id: true },
      _sum: { winAmount: true }
    })

    const gamesPlayed = totalStats._count.id
    const totalWinnings = totalStats._sum.winAmount || 0

    // Games played milestones
    if ([10, 50, 100, 500, 1000].includes(gamesPlayed)) {
      achievements.push({
        type: 'milestone',
        title: `${gamesPlayed} Games Played!`,
        description: `You've reached ${gamesPlayed} games played`,
        icon: '🎮',
        userId,
        username: user.username,
        timestamp: new Date()
      })
    }

    // Winnings milestones
    const winningsMilestones = [10000, 50000, 100000, 500000, 1000000] // $100, $500, $1000, $5000, $10000
    for (const milestone of winningsMilestones) {
      if (totalWinnings >= milestone && totalWinnings - gameData.winAmount < milestone) {
        achievements.push({
          type: 'milestone',
          title: `$${milestone / 100} Total Winnings!`,
          description: `You've won over $${milestone / 100} in total`,
          icon: '💎',
          userId,
          username: user.username,
          timestamp: new Date()
        })
      }
    }

    return achievements
  }

  private async updateRelevantLeaderboards(gameType: GameType) {
    const timePeriods = ['daily', 'weekly', 'monthly', 'alltime']
    const gameTypes = ['overall', gameType]

    for (const gt of gameTypes) {
      for (const timePeriod of timePeriods) {
        const cacheKey = `${gt}-${timePeriod}`
        const roomName = `leaderboard-${cacheKey}`
        
        const room = this.io.sockets.adapter.rooms.get(roomName)
        if (room && room.size > 0) {
          const leaderboardData = await this.fetchLeaderboardData(gt as any, timePeriod)
          this.leaderboardCache.set(cacheKey, leaderboardData)
          
          this.io.to(roomName).emit('leaderboard_update', {
            gameType: gt,
            timePeriod,
            data: leaderboardData
          })
        }
      }
    }
  }

  public destroy() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval)
    }
    this.io.close()
  }
}
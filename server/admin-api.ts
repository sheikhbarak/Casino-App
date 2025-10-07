import { Router } from 'express'
import { PrismaClient, UserRole, GameType } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { authenticateUser, requireAdmin, requireSuperAdmin, logAction } from './admin-middleware'

const router = Router()
const prisma = new PrismaClient()

// Apply authentication middleware to all admin routes
router.use(authenticateUser)

// User Management Routes
router.get('/users', requireAdmin, logAction('View users list', 'user'), async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 20
    const search = req.query.search as string
    const role = req.query.role as UserRole
    const status = req.query.status as string

    const skip = (page - 1) * limit
    
    const where: any = {}
    if (search) {
      where.OR = [
        { email: { contains: search } },
        { username: { contains: search } },
        { firstName: { contains: search } },
        { lastName: { contains: search } }
      ]
    }
    if (role) where.role = role
    if (status === 'active') where.isActive = true
    if (status === 'inactive') where.isActive = false

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          username: true,
          firstName: true,
          lastName: true,
          role: true,
          balance: true,
          isActive: true,
          isVerified: true,
          lastLogin: true,
          createdAt: true,
          totalWagered: true,
          totalWon: true,
          gamesPlayed: true
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.user.count({ where })
    ])

    res.json({
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' })
  }
})

router.get('/users/:id', requireAdmin, logAction('View user details', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        dateOfBirth: true,
        country: true,
        role: true,
        balance: true,
        isActive: true,
        isVerified: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
        totalWagered: true,
        totalWon: true,
        gamesPlayed: true
      }
    })

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    res.json({ user })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' })
  }
})

router.put('/users/:id', requireAdmin, logAction('Update user', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    const { email, username, firstName, lastName, role, isActive, isVerified, balance } = req.body

    // Only super admins can change roles or modify other admins
    if (role || req.body.hasOwnProperty('isActive')) {
      const targetUser = await prisma.user.findUnique({ where: { id: userId } })
      if (targetUser?.role === UserRole.SUPER_ADMIN && req.user?.role !== UserRole.SUPER_ADMIN) {
        return res.status(403).json({ error: 'Cannot modify super admin accounts' })
      }
      if (role && req.user?.role !== UserRole.SUPER_ADMIN) {
        return res.status(403).json({ error: 'Only super admins can change user roles' })
      }
    }

    const updateData: any = {}
    if (email) updateData.email = email
    if (username) updateData.username = username
    if (firstName) updateData.firstName = firstName
    if (lastName) updateData.lastName = lastName
    if (role && req.user?.role === UserRole.SUPER_ADMIN) updateData.role = role
    if (typeof isActive === 'boolean') updateData.isActive = isActive
    if (typeof isVerified === 'boolean') updateData.isVerified = isVerified
    if (typeof balance === 'number') updateData.balance = balance

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        role: true,
        balance: true,
        isActive: true,
        isVerified: true
      }
    })

    res.json({ user })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user' })
  }
})

router.delete('/users/:id', requireSuperAdmin, logAction('Delete user', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    
    // Prevent deletion of super admin accounts
    const targetUser = await prisma.user.findUnique({ where: { id: userId } })
    if (targetUser?.role === UserRole.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Cannot delete super admin accounts' })
    }

    await prisma.user.delete({ where: { id: userId } })
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' })
  }
})

// Ban user endpoint
router.post('/users/:id/ban', requireAdmin, logAction('Ban user', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    const { reason } = req.body

    // Check if user exists and is not a super admin
    const targetUser = await prisma.user.findUnique({ where: { id: userId } })
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' })
    }

    if (targetUser.role === UserRole.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Cannot ban super admin accounts' })
    }

    // Prevent admins from banning other admins unless they are super admin
    if (targetUser.role === UserRole.ADMIN && req.user?.role !== UserRole.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Only super admins can ban admin accounts' })
    }

    // Update user to banned status
    const user = await prisma.user.update({
      where: { id: userId },
      data: { isActive: false },
      select: {
        id: true,
        email: true,
        username: true,
        isActive: true,
        role: true
      }
    })

    res.json({ 
      message: 'User banned successfully',
      user,
      reason: reason || 'No reason provided'
    })
  } catch (error) {
    console.error('Ban user error:', error)
    res.status(500).json({ error: 'Failed to ban user' })
  }
})

// Unban user endpoint
router.post('/users/:id/unban', requireAdmin, logAction('Unban user', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)

    // Check if user exists
    const targetUser = await prisma.user.findUnique({ where: { id: userId } })
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Update user to active status
    const user = await prisma.user.update({
      where: { id: userId },
      data: { isActive: true },
      select: {
        id: true,
        email: true,
        username: true,
        isActive: true,
        role: true
      }
    })

    res.json({ 
      message: 'User unbanned successfully',
      user
    })
  } catch (error) {
    console.error('Unban user error:', error)
    res.status(500).json({ error: 'Failed to unban user' })
  }
})

// Get user transaction history
router.get('/users/:id/transactions', requireAdmin, logAction('View user transactions', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 50
    const offset = (page - 1) * limit

    // Check if user exists
    const user = await prisma.user.findUnique({ 
      where: { id: userId },
      select: { id: true, username: true, email: true }
    })
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Get transactions with pagination
    const [transactions, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
        select: {
          id: true,
          type: true,
          amount: true,
          balanceBefore: true,
          balanceAfter: true,
          description: true,
          reference: true,
          createdAt: true
        }
      }),
      prisma.transaction.count({ where: { userId } })
    ])

    // Get transaction summary
    const summary = await prisma.transaction.aggregate({
      where: { userId },
      _sum: {
        amount: true
      },
      _count: {
        id: true
      }
    })

    // Get transaction breakdown by type
    const breakdown = await prisma.transaction.groupBy({
      by: ['type'],
      where: { userId },
      _sum: {
        amount: true
      },
      _count: {
        id: true
      }
    })

    res.json({
      user,
      transactions,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      },
      summary: {
        totalTransactions: summary._count.id || 0,
        totalAmount: summary._sum.amount || 0,
        breakdown: breakdown.map(item => ({
          type: item.type,
          count: item._count.id,
          amount: item._sum.amount || 0
        }))
      }
    })
  } catch (error) {
    console.error('Get user transactions error:', error)
    res.status(500).json({ error: 'Failed to fetch user transactions' })
  }
})

// Reset user password
router.post('/users/:id/reset-password', requireAdmin, logAction('Reset user password', 'user'), async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    const { newPassword, temporary = true } = req.body

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' })
    }

    // Check if user exists
    const targetUser = await prisma.user.findUnique({ where: { id: userId } })
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Prevent non-super admins from resetting super admin passwords
    if (targetUser.role === UserRole.SUPER_ADMIN && req.user?.role !== UserRole.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Only super admins can reset super admin passwords' })
    }

    // Prevent admins from resetting other admin passwords unless they are super admin
    if (targetUser.role === UserRole.ADMIN && req.user?.role !== UserRole.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Only super admins can reset admin passwords' })
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10)

    // Update user password
    const user = await prisma.user.update({
      where: { id: userId },
      data: { 
        password: hashedPassword,
        // If temporary password, user should change it on next login
        // Note: You might want to add a 'mustChangePassword' field to the schema
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true
      }
    })

    res.json({ 
      message: 'Password reset successfully',
      user,
      temporary
    })
  } catch (error) {
    console.error('Reset password error:', error)
    res.status(500).json({ error: 'Failed to reset password' })
  }
})

// Game Settings Routes
router.get('/game-settings', requireAdmin, async (req, res) => {
  try {
    const gameType = req.query.gameType as string
    const where = gameType ? { gameType: gameType as GameType } : {}
    
    const settings = await prisma.gameSetting.findMany({
      where,
      orderBy: [{ gameType: 'asc' }, { settingKey: 'asc' }]
    })

    res.json({ settings })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch game settings' })
  }
})

router.put('/game-settings/:id', requireAdmin, logAction('Update game setting', 'setting'), async (req, res) => {
  try {
    const settingId = parseInt(req.params.id)
    const { settingValue, description, isActive } = req.body

    const setting = await prisma.gameSetting.update({
      where: { id: settingId },
      data: {
        settingValue,
        description,
        isActive
      }
    })

    res.json({ setting })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update game setting' })
  }
})

router.post('/game-settings', requireAdmin, logAction('Create game setting', 'setting'), async (req, res) => {
  try {
    const { gameType, settingKey, settingValue, description } = req.body

    const setting = await prisma.gameSetting.create({
      data: {
        gameType,
        settingKey,
        settingValue,
        description
      }
    })

    res.json({ setting })
  } catch (error) {
    res.status(500).json({ error: 'Failed to create game setting' })
  }
})

// Enhanced Game Configuration Endpoints

// Get game configuration summary
router.get('/game-config/:gameType', requireAdmin, async (req, res) => {
  try {
    const gameType = req.params.gameType.toUpperCase() as GameType
    
    const settings = await prisma.gameSetting.findMany({
      where: { gameType, isActive: true },
      orderBy: { settingKey: 'asc' }
    })

    // Group settings by category for easier frontend handling
    const config = {
      gameType,
      rtp: settings.find(s => s.settingKey === 'rtp_percentage')?.settingValue || '96.0',
      houseEdge: settings.find(s => s.settingKey === 'house_edge')?.settingValue || '4.0',
      minBet: settings.find(s => s.settingKey === 'min_bet')?.settingValue || '100',
      maxBet: settings.find(s => s.settingKey === 'max_bet')?.settingValue || '100000',
      maxPayout: settings.find(s => s.settingKey === 'max_payout')?.settingValue || '1000000',
      gameSpecific: {} as Record<string, any>
    }

    // Add game-specific settings
    settings.forEach(setting => {
      if (!['rtp_percentage', 'house_edge', 'min_bet', 'max_bet', 'max_payout'].includes(setting.settingKey)) {
        (config.gameSpecific as Record<string, any>)[setting.settingKey] = {
          value: setting.settingValue,
          description: setting.description
        }
      }
    })

    res.json({ config, allSettings: settings })
  } catch (error) {
    console.error('Game config fetch error:', error)
    res.status(500).json({ error: 'Failed to fetch game configuration' })
  }
})

// Update multiple game settings at once
router.put('/game-config/:gameType', requireAdmin, logAction('Update game configuration', 'setting'), async (req, res) => {
  try {
    const gameType = req.params.gameType.toUpperCase() as GameType
    const { rtp, houseEdge, minBet, maxBet, maxPayout, gameSpecific } = req.body

    // Validation
    const rtpNum = parseFloat(rtp)
    const houseEdgeNum = parseFloat(houseEdge)
    
    if (rtpNum < 80 || rtpNum > 99.9) {
      return res.status(400).json({ error: 'RTP must be between 80% and 99.9%' })
    }
    
    if (houseEdgeNum < 0.1 || houseEdgeNum > 20) {
      return res.status(400).json({ error: 'House edge must be between 0.1% and 20%' })
    }

    if (Math.abs(rtpNum + houseEdgeNum - 100) > 0.1) {
      return res.status(400).json({ error: 'RTP and House Edge must sum to approximately 100%' })
    }

    const updates = [
      { key: 'rtp_percentage', value: rtp },
      { key: 'house_edge', value: houseEdge },
      { key: 'min_bet', value: minBet },
      { key: 'max_bet', value: maxBet },
      { key: 'max_payout', value: maxPayout }
    ]

    // Add game-specific settings
    if (gameSpecific) {
      Object.entries(gameSpecific).forEach(([key, value]) => {
        updates.push({ key, value: typeof value === 'object' ? JSON.stringify(value) : String(value) })
      })
    }

    // Update all settings in a transaction
    await prisma.$transaction(async (tx) => {
      for (const update of updates) {
        await tx.gameSetting.upsert({
          where: {
            gameType_settingKey: {
              gameType,
              settingKey: update.key
            }
          },
          update: {
            settingValue: update.value,
            updatedAt: new Date()
          },
          create: {
            gameType,
            settingKey: update.key,
            settingValue: update.value,
            description: `${update.key.replace('_', ' ')} setting for ${gameType}`
          }
        })
      }
    })

    res.json({ message: 'Game configuration updated successfully' })
  } catch (error) {
    console.error('Game config update error:', error)
    res.status(500).json({ error: 'Failed to update game configuration' })
  }
})

// Reset game settings to defaults
router.post('/game-config/:gameType/reset', requireSuperAdmin, logAction('Reset game configuration', 'setting'), async (req, res) => {
  try {
    const gameType = req.params.gameType.toUpperCase() as GameType
    
    // Default configurations
    const defaults = {
      SLOTS: {
        rtp_percentage: '96.5',
        house_edge: '3.5',
        min_bet: '100',
        max_bet: '100000',
        max_payout: '1000000',
        symbol_frequencies: JSON.stringify({
          '🍒': 25, '🍋': 25, '🍊': 20, '🍇': 15, '⭐': 10, '💎': 5
        }),
        symbol_multipliers: JSON.stringify({
          '💎': 10, '⭐': 5, '🍇': 3, '🍊': 2, '🍋': 2, '🍒': 2
        }),
        paylines: '5'
      },
      DICE: {
        rtp_percentage: '99.0',
        house_edge: '1.0',
        min_bet: '100',
        max_bet: '100000',
        max_payout: '1000000',
        min_target: '1',
        max_target: '99',
        payout_multiplier_base: '0.99'
      },
      CRASH: {
        rtp_percentage: '97.0',
        house_edge: '3.0',
        min_bet: '100',
        max_bet: '100000',
        max_payout: '1000000',
        min_cashout: '1.01',
        max_multiplier: '100.0',
        crash_curve_base: '1.0',
        crash_curve_range: '10.0'
      }
    }

    const defaultSettings = defaults[gameType]
    if (!defaultSettings) {
      return res.status(400).json({ error: 'Invalid game type' })
    }

    // Reset all settings for this game type
    await prisma.$transaction(async (tx) => {
      // Delete existing settings
      await tx.gameSetting.deleteMany({
        where: { gameType }
      })

      // Create default settings
      for (const [key, value] of Object.entries(defaultSettings)) {
        await tx.gameSetting.create({
          data: {
            gameType,
            settingKey: key,
            settingValue: value,
            description: `${key.replace('_', ' ')} setting for ${gameType}`
          }
        })
      }
    })

    res.json({ message: `${gameType} configuration reset to defaults` })
  } catch (error) {
    console.error('Game config reset error:', error)
    res.status(500).json({ error: 'Failed to reset game configuration' })
  }
})

// Get all game configurations summary
router.get('/game-configs/summary', requireAdmin, async (req, res) => {
  try {
    const allSettings = await prisma.gameSetting.findMany({
      where: { isActive: true },
      orderBy: [{ gameType: 'asc' }, { settingKey: 'asc' }]
    })

    const summary: Record<string, Record<string, string>> = {}
    allSettings.forEach(setting => {
      if (!summary[setting.gameType]) {
        summary[setting.gameType] = {}
      }
      summary[setting.gameType][setting.settingKey] = setting.settingValue
    })

    res.json({ summary })
  } catch (error) {
    console.error('Game configs summary error:', error)
    res.status(500).json({ error: 'Failed to fetch game configurations summary' })
  }
})

// Analytics Routes
router.get('/analytics/overview', requireAdmin, async (req, res) => {
  try {
    const today = new Date()
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
    const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
    const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)

    const [
      totalUsers,
      activeUsersToday,
      totalRevenue,
      revenueToday,
      totalGames,
      gamesToday
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({
        where: {
          lastLogin: { gte: yesterday }
        }
      }),
      prisma.transaction.aggregate({
        where: { type: 'GAME_LOSS' },
        _sum: { amount: true }
      }),
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_LOSS',
          createdAt: { gte: yesterday }
        },
        _sum: { amount: true }
      }),
      prisma.gameHistory.count(),
      prisma.gameHistory.count({
        where: {
          createdAt: { gte: yesterday }
        }
      })
    ])

    res.json({
      overview: {
        totalUsers,
        activeUsersToday,
        totalRevenue: Math.abs(totalRevenue._sum.amount || 0),
        revenueToday: Math.abs(revenueToday._sum.amount || 0),
        totalGames,
        gamesToday
      }
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch analytics overview' })
  }
})

router.get('/analytics/revenue', requireAdmin, async (req, res) => {
  try {
    const { period = '7d' } = req.query
    const days = period === '30d' ? 30 : 7
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const revenue = await prisma.transaction.groupBy({
      by: ['createdAt'],
      where: {
        type: 'GAME_LOSS',
        createdAt: { gte: startDate }
      },
      _sum: { amount: true }
    })

    res.json({ revenue })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch revenue analytics' })
  }
})

router.get('/analytics/games', requireAdmin, async (req, res) => {
  try {
    const gameStats = await prisma.gameHistory.groupBy({
      by: ['gameType'],
      _count: { id: true },
      _sum: { betAmount: true, winAmount: true }
    })

    res.json({ gameStats })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch game analytics' })
  }
})

// Site Settings Management
router.get('/site-settings', requireAdmin, async (req, res) => {
  try {
    const settings = await prisma.siteSetting.findMany({
      orderBy: { key: 'asc' }
    })
    res.json(settings)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch site settings' })
  }
})

router.put('/site-settings/:id', requireAdmin, logAction('Update site setting', 'setting'), async (req, res) => {
  try {
    const settingId = parseInt(req.params.id)
    const { value } = req.body

    const updatedSetting = await prisma.siteSetting.update({
      where: { id: settingId },
      data: { value }
    })

    res.json(updatedSetting)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update site setting' })
  }
})

// Admin Actions Log
router.get('/admin-actions', requireAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 20
    const skip = (page - 1) * limit

    const [actions, total] = await Promise.all([
      prisma.adminAction.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          admin: {
            select: { id: true, username: true, email: true }
          }
        }
      }),
      prisma.adminAction.count()
    ])

    res.json({
      actions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admin actions' })
  }
})

// Real-time active players
router.get('/analytics/real-time/active-players', requireAdmin, async (req, res) => {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)
    
    const activeSessions = await prisma.userSession.findMany({
      where: {
        isActive: true,
        lastActivity: { gte: fiveMinutesAgo }
      },
      include: {
        user: {
          select: { id: true, username: true, email: true }
        }
      }
    })

    const activePlayersCount = activeSessions.length
    const totalWageredLast5Min = activeSessions.reduce((sum: number, session: any) => sum + (session.totalWagered || 0), 0)
    const totalGamesLast5Min = activeSessions.reduce((sum: number, session: any) => sum + (session.gamesPlayed || 0), 0)

    res.json({
      activePlayersCount,
      totalWageredLast5Min,
      totalGamesLast5Min,
      activeSessions: activeSessions.map((session: any) => ({
        sessionId: session.sessionId,
        user: session.user,
        startTime: session.startTime,
        lastActivity: session.lastActivity,
        totalBets: session.totalBets || 0,
        totalWagered: session.totalWagered || 0,
        totalWon: session.totalWon || 0,
        gamesPlayed: session.gamesPlayed || 0
      }))
    })
  } catch (error) {
    console.error('Real-time active players error:', error)
    res.status(500).json({ error: 'Failed to fetch active players data' })
  }
})

// Real-time live stats
router.get('/analytics/real-time/live-stats', requireAdmin, async (req, res) => {
  try {
    const now = new Date()
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const [
      recentGames,
      hourlyRevenue,
      dailyRevenue,
      activeUsers,
      recentTransactions
    ] = await Promise.all([
      prisma.gameHistory.count({
        where: { createdAt: { gte: oneHourAgo } }
      }),
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_LOSS',
          createdAt: { gte: oneHourAgo }
        },
        _sum: { amount: true }
      }),
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_LOSS',
          createdAt: { gte: oneDayAgo }
        },
        _sum: { amount: true }
      }),
      prisma.userSession.count({
        where: {
          isActive: true,
          lastActivity: { gte: oneHourAgo }
        }
      }),
      prisma.transaction.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, username: true, email: true }
          }
        }
      })
    ])

    res.json({
      liveStats: {
        gamesLastHour: recentGames,
        revenueLastHour: Math.abs(hourlyRevenue._sum.amount || 0),
        revenueToday: Math.abs(dailyRevenue._sum.amount || 0),
        activeUsersLastHour: activeUsers
      },
      recentTransactions: recentTransactions.map(tx => ({
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        user: tx.user,
        createdAt: tx.createdAt
      }))
    })
  } catch (error) {
    console.error('Live stats error:', error)
    res.status(500).json({ error: 'Failed to fetch live stats' })
  }
})

// Revenue by game type
router.get('/analytics/revenue/by-game', requireAdmin, async (req, res) => {
  try {
    const { period = '7d' } = req.query
    const days = period === '30d' ? 30 : 7
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const revenueByGame = await prisma.gameHistory.groupBy({
      by: ['gameType'],
      where: {
        createdAt: { gte: startDate }
      },
      _count: { id: true },
      _sum: { betAmount: true, winAmount: true },
      _avg: { betAmount: true, multiplier: true }
    })

    const formattedData = revenueByGame.map(game => ({
      gameType: game.gameType,
      totalGames: game._count.id,
      totalBets: game._sum.betAmount || 0,
      totalWins: game._sum.winAmount || 0,
      revenue: (game._sum.betAmount || 0) - (game._sum.winAmount || 0),
      averageBet: game._avg.betAmount || 0,
      averageMultiplier: game._avg.multiplier || 0,
      houseEdge: game._sum.betAmount ? 
        (((game._sum.betAmount - (game._sum.winAmount || 0)) / game._sum.betAmount) * 100) : 0
    }))

    res.json({ revenueByGame: formattedData })
  } catch (error) {
    console.error('Revenue by game error:', error)
    res.status(500).json({ error: 'Failed to fetch revenue by game data' })
  }
})

// User activity heatmap
router.get('/analytics/user-activity/heatmap', requireAdmin, async (req, res) => {
  try {
    const { period = '7d' } = req.query
    const days = period === '30d' ? 30 : 7
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const activityData = await prisma.playerActivity.findMany({
      where: {
        timestamp: { gte: startDate }
      },
      orderBy: { timestamp: 'asc' }
    })

    // Group by hour and day
    const heatmapData = activityData.reduce((acc: any, activity) => {
      const date = activity.timestamp.toISOString().split('T')[0]
      const hour = activity.timestamp.getHours()
      
      if (!acc[date]) {
        acc[date] = {}
      }
      if (!acc[date][hour]) {
        acc[date][hour] = 0
      }
      // Use a default value of 1 since sessionDuration doesn't exist in the model
      acc[date][hour] += 1
      
      return acc
    }, {})

    res.json({ heatmapData })
  } catch (error) {
    console.error('User activity heatmap error:', error)
    res.status(500).json({ error: 'Failed to fetch user activity heatmap' })
  }
})

// Financial reports
router.get('/analytics/financial/reports', requireAdmin, async (req, res) => {
  try {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)

    const [
      currentMonthRevenue,
      lastMonthRevenue,
      currentMonthExpenses,
      profitMargins,
      projectedRevenue
    ] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_LOSS',
          createdAt: { gte: startOfMonth }
        },
        _sum: { amount: true }
      }),
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_LOSS',
          createdAt: { gte: startOfLastMonth, lte: endOfLastMonth }
        },
        _sum: { amount: true }
      }),
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_WIN',
          createdAt: { gte: startOfMonth }
        },
        _sum: { amount: true }
      }),
      prisma.gameHistory.groupBy({
        by: ['gameType'],
        where: { createdAt: { gte: startOfMonth } },
        _sum: { betAmount: true, winAmount: true }
      }),
      // Simple projection based on current month performance
      prisma.transaction.aggregate({
        where: {
          type: 'GAME_LOSS',
          createdAt: { gte: startOfMonth }
        },
        _sum: { amount: true }
      })
    ])

    const currentRevenue = Math.abs(currentMonthRevenue._sum.amount || 0)
    const lastRevenue = Math.abs(lastMonthRevenue._sum.amount || 0)
    const expenses = Math.abs(currentMonthExpenses._sum.amount || 0)
    
    // Calculate growth rate
    const growthRate = lastRevenue > 0 ? ((currentRevenue - lastRevenue) / lastRevenue) * 100 : 0

    // Simple projection (current daily average * remaining days)
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    const daysPassed = now.getDate()
    const dailyAverage = currentRevenue / daysPassed
    const projected = dailyAverage * daysInMonth

    res.json({
      currentMonth: {
        revenue: currentRevenue,
        expenses: expenses,
        profit: currentRevenue - expenses,
        growthRate
      },
      lastMonth: {
        revenue: lastRevenue
      },
      projections: {
        monthEnd: projected,
        confidence: daysPassed > 7 ? 'high' : 'medium'
      },
      profitMargins: profitMargins.map((game: any) => ({
        gameType: game.gameType,
        revenue: (game._sum.betAmount || 0) - (game._sum.winAmount || 0),
        margin: game._sum.betAmount ? 
          (((game._sum.betAmount - game._sum.winAmount) / game._sum.betAmount) * 100) : 0
      }))
    })
  } catch (error) {
    console.error('Financial reports error:', error)
    res.status(500).json({ error: 'Failed to fetch financial reports' })
  }
})

// Risk events
router.get('/analytics/risk/events', requireAdmin, async (req, res) => {
  try {
    const { severity = 'all' } = req.query

    const where: any = {}
    if (severity !== 'all') {
      where.severity = severity
    }

    const riskEvents = await prisma.riskEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: {
          select: { id: true, username: true, email: true }
        }
      }
    })

    // Get risk statistics
    const riskStats = await prisma.riskEvent.groupBy({
      by: ['severity'],
      _count: { id: true }
    })

    res.json({
      events: riskEvents.map((event: any) => ({
        id: event.id,
        eventType: event.eventType,
        severity: event.severity,
        description: event.description,
        isResolved: event.isResolved,
        user: event.user,
        createdAt: event.createdAt,
        resolvedAt: event.resolvedAt
      })),
      statistics: riskStats
    })
  } catch (error) {
    console.error('Risk events error:', error)
    res.status(500).json({ error: 'Failed to fetch risk events' })
  }
})

router.post('/analytics/risk/events/:id/resolve', requireAdmin, logAction('Resolve risk event', 'risk'), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id)
    const adminId = (req as any).user?.id

    if (!adminId) {
      return res.status(401).json({ error: 'Admin user not found' })
    }

    const resolvedEvent = await prisma.riskEvent.update({
      where: { id: eventId },
      data: {
        isResolved: true,
        resolvedBy: adminId,
        resolvedAt: new Date()
      },
      include: {
        user: {
          select: { id: true, username: true, email: true }
        }
      }
    })

    res.json(resolvedEvent)
  } catch (error) {
    console.error('Resolve risk event error:', error)
    res.status(500).json({ error: 'Failed to resolve risk event' })
  }
})

// User behavior analysis
router.get('/analytics/user-behavior/:userId', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId)
    const { period = '30d' } = req.query
    const days = period === '90d' ? 90 : 30
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const [
      behaviorPattern,
      activityHistory,
      riskEvents
    ] = await Promise.all([
      prisma.userBehaviorPattern.findFirst({
        where: { userId }
      }),
      prisma.playerActivity.findMany({
        where: {
          userId,
          timestamp: { gte: startDate }
        },
        orderBy: { timestamp: 'desc' }
      }),
      prisma.riskEvent.findMany({
        where: {
          userId,
          createdAt: { gte: startDate }
        },
        orderBy: { createdAt: 'desc' }
      })
    ])

    // Calculate behavior metrics
    const totalSessions = activityHistory.length
    const avgSessionDuration = 0 // Default since sessionDuration doesn't exist
    const totalWagered = 0 // Default since totalWagered doesn't exist in playerActivity
    const avgBetSize = 0 // Default since averageBetSize doesn't exist

    // Risk assessment - use confidence as a proxy for risk score
    const riskScore = behaviorPattern?.confidence || 0
    const riskLevel = riskScore > 80 ? 'HIGH' : riskScore > 50 ? 'MEDIUM' : 'LOW'

    res.json({
      userId,
      period,
      behaviorMetrics: {
        totalSessions,
        avgSessionDuration,
        totalWagered,
        avgBetSize,
        riskScore,
        riskLevel
      },
      activityHistory: activityHistory.map((activity: any) => ({
        timestamp: activity.timestamp,
        activityType: activity.activityType,
        gameType: activity.gameType,
        metadata: activity.metadata
      })),
      riskEvents
    })
  } catch (error) {
    console.error('User behavior analysis error:', error)
    res.status(500).json({ error: 'Failed to fetch user behavior analysis' })
  }
})

export default router
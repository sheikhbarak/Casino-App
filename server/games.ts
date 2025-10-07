import { Router, Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { PrismaClient, GameType } from '@prisma/client'
import { secureRandomChoice, secureRandomInt, secureRandomFloat } from './crypto-utils'
import { sanitizeString } from './admin-middleware'
import rateLimit from 'express-rate-limit'

const router = Router()
const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'

// Rate limiting for game endpoints
const gameRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // limit each IP to 30 game requests per minute
  message: { error: 'Too many game requests, please slow down' },
  standardHeaders: true,
  legacyHeaders: false,
})

// Apply rate limiting to all game routes
router.use(gameRateLimit)

interface AuthenticatedRequest extends Request {
  user?: any
}

// Helper function to get game settings
async function getGameSettings(gameType: GameType) {
  const settings = await prisma.gameSetting.findMany({
    where: { gameType }
  })
  
  const settingsMap: { [key: string]: any } = {}
  settings.forEach(setting => {
    try {
      settingsMap[setting.settingKey] = JSON.parse(setting.settingValue)
    } catch {
      settingsMap[setting.settingKey] = setting.settingValue
    }
  })
  
  return settingsMap
}

// Helper function to get weighted random symbol based on frequencies
function getWeightedRandomSymbol(symbolFrequencies: { [key: string]: number }) {
  const symbols = Object.keys(symbolFrequencies)
  const weights = Object.values(symbolFrequencies)
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0)
  
  let random = secureRandomFloat() * totalWeight
  for (let i = 0; i < symbols.length; i++) {
    random -= weights[i]
    if (random <= 0) {
      return symbols[i]
    }
  }
  return symbols[symbols.length - 1]
}

// Authentication middleware
async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const token = req.cookies.token
    if (!token) return res.status(401).json({ error: 'Not authenticated' })
    
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number }
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } })
    if (!user) return res.status(401).json({ error: 'User not found' })
    
    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Invalid token' })
  }
}

// Slots Game
router.post('/slots', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { betAmount } = req.body
    const user = req.user
    
    // Input validation and sanitization
    if (!betAmount) {
      return res.status(400).json({ error: 'Bet amount is required' })
    }
    
    // Validate betAmount is a number
    const parsedBetAmount = parseFloat(betAmount)
    if (isNaN(parsedBetAmount) || !isFinite(parsedBetAmount)) {
      return res.status(400).json({ error: 'Bet amount must be a valid number' })
    }
    
    if (parsedBetAmount <= 0) {
      return res.status(400).json({ error: 'Bet amount must be positive' })
    }
    
    // Check for reasonable bet amount (prevent extremely large numbers)
    if (parsedBetAmount > 1000000) {
      return res.status(400).json({ error: 'Bet amount too large' })
    }
    
    // Get configurable settings
    const settings = await getGameSettings(GameType.SLOTS)
    const minBet = settings.min_bet || 1
    const maxBet = settings.max_bet || 1000
    const maxPayout = settings.max_payout || 10000
    const symbolFrequencies = settings.symbol_frequencies || {
      '🍒': 30, '🍋': 25, '🍊': 20, '🍇': 15, '⭐': 8, '💎': 2
    }
    const symbolMultipliers = settings.symbol_multipliers || {
      '🍒': 2, '🍋': 2, '🍊': 2, '🍇': 3, '⭐': 5, '💎': 10
    }
    
    if (parsedBetAmount < minBet) {
      return res.status(400).json({ error: `Minimum bet is ${minBet}` })
    }
    
    if (parsedBetAmount > maxBet) {
      return res.status(400).json({ error: `Maximum bet is ${maxBet}` })
    }
    
    if (parsedBetAmount > user.balance) {
      return res.status(400).json({ error: 'Insufficient balance' })
    }
    
    // Generate slot symbols using weighted frequencies
    const reels = [
      [getWeightedRandomSymbol(symbolFrequencies), getWeightedRandomSymbol(symbolFrequencies), getWeightedRandomSymbol(symbolFrequencies)],
      [getWeightedRandomSymbol(symbolFrequencies), getWeightedRandomSymbol(symbolFrequencies), getWeightedRandomSymbol(symbolFrequencies)],
      [getWeightedRandomSymbol(symbolFrequencies), getWeightedRandomSymbol(symbolFrequencies), getWeightedRandomSymbol(symbolFrequencies)]
    ]
    
    // Check for wins (simplified - just check middle row)
    const middleRow = [reels[0][1], reels[1][1], reels[2][1]]
    let multiplier = 0
    
    if (middleRow[0] === middleRow[1] && middleRow[1] === middleRow[2]) {
      // Three of a kind - use configurable multipliers
      multiplier = symbolMultipliers[middleRow[0]] || 1
    }
    
    let payout = parsedBetAmount * multiplier
    
    // Apply max payout limit
    if (payout > maxPayout) {
      payout = maxPayout
    }
    
    const newBalance = user.balance - parsedBetAmount + payout
    
    // Update user balance
    await prisma.user.update({
      where: { id: user.id },
      data: { balance: newBalance }
    })
    
    res.json({
      result: reels,
      payout,
      newBalance,
      won: payout > 0,
      multiplier
    })
  } catch (error) {
    console.error('Slots game error:', error)
    res.status(500).json({ error: 'Game error' })
  }
})

// Dice Game
router.post('/dice', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { betAmount, target, isOver } = req.body
    const user = req.user
    
    // Input validation and sanitization
    if (!betAmount) {
      return res.status(400).json({ error: 'Bet amount is required' })
    }
    
    if (target === undefined || target === null) {
      return res.status(400).json({ error: 'Target is required' })
    }
    
    if (typeof isOver !== 'boolean') {
      return res.status(400).json({ error: 'isOver must be a boolean' })
    }
    
    // Validate betAmount is a number
    const parsedBetAmount = parseFloat(betAmount)
    if (isNaN(parsedBetAmount) || !isFinite(parsedBetAmount)) {
      return res.status(400).json({ error: 'Bet amount must be a valid number' })
    }
    
    if (parsedBetAmount <= 0) {
      return res.status(400).json({ error: 'Bet amount must be positive' })
    }
    
    // Check for reasonable bet amount
    if (parsedBetAmount > 1000000) {
      return res.status(400).json({ error: 'Bet amount too large' })
    }
    
    // Validate target is a number
    const parsedTarget = parseInt(target)
    if (isNaN(parsedTarget) || !isFinite(parsedTarget)) {
      return res.status(400).json({ error: 'Target must be a valid number' })
    }
    
    // Get configurable settings
    const settings = await getGameSettings(GameType.DICE)
    const minBet = settings.min_bet || 1
    const maxBet = settings.max_bet || 1000
    const maxPayout = settings.max_payout || 10000
    const houseEdge = settings.house_edge || 1 // percentage
    const minTarget = settings.min_target || 1
    const maxTarget = settings.max_target || 99
    
    if (parsedBetAmount < minBet) {
      return res.status(400).json({ error: `Minimum bet is ${minBet}` })
    }
    
    if (parsedBetAmount > maxBet) {
      return res.status(400).json({ error: `Maximum bet is ${maxBet}` })
    }
    
    if (parsedBetAmount > user.balance) {
      return res.status(400).json({ error: 'Insufficient balance' })
    }
    
    if (parsedTarget < minTarget || parsedTarget > maxTarget) {
      return res.status(400).json({ error: `Target must be between ${minTarget} and ${maxTarget}` })
    }
    
    const roll = secureRandomInt(100) + 1
    const won = isOver ? roll > parsedTarget : roll < parsedTarget
    const winChance = isOver ? (100 - parsedTarget) / 100 : parsedTarget / 100
    
    // Apply configurable house edge
    const houseEdgeMultiplier = (100 - houseEdge) / 100
    const multiplier = won ? (houseEdgeMultiplier / winChance) : 0
    
    let payout = won ? Math.floor(parsedBetAmount * multiplier) : 0
    
    // Apply max payout limit
    if (payout > maxPayout) {
      payout = maxPayout
    }
    
    const newBalance = user.balance - parsedBetAmount + payout
    
    // Update user balance and save game history
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { balance: newBalance }
      })
      
      // Save dice game history
      await tx.diceGameHistory.create({
        data: {
          userId: user.id,
          betAmount: parsedBetAmount,
          rollResult: roll,
          target: parsedTarget,
          isOver,
          winAmount: payout,
          isWin: won,
          multiplier: won ? multiplier : 0
        }
      })
      
      // Save transaction record
      await tx.transaction.create({
        data: {
          userId: user.id,
          amount: won ? payout - betAmount : -betAmount,
          type: won ? 'GAME_WIN' : 'GAME_LOSS',
          balanceBefore: user.balance,
          balanceAfter: newBalance,
          description: `Dice game: ${won ? 'Won' : 'Lost'} - Roll ${roll} (${isOver ? 'Over' : 'Under'} ${target})`
        }
      })
    })
    
    res.json({
      roll,
      won,
      win: payout,
      balance: newBalance,
      multiplier: won ? multiplier : 0
    })
  } catch (error) {
    console.error('Dice game error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Dice Game History
router.get('/dice/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const history = await prisma.diceGameHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50 // Limit to last 50 games
    })
    
    res.json({ history })
  } catch (error) {
    console.error('Dice history error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Crash Game
router.post('/crash', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { betAmount, cashOutAt } = req.body
    const user = req.user
    
    // Get configurable settings
    const settings = await getGameSettings(GameType.CRASH)
    const minBet = settings.min_bet || 1
    const maxBet = settings.max_bet || 1000
    const maxPayout = settings.max_payout || 10000
    const minCashOut = settings.min_cash_out || 1.01
    const maxCashOut = settings.max_cash_out || 100
    const crashCurveBase = settings.crash_curve_base || 10
    const crashCurveOffset = settings.crash_curve_offset || 1
    
    if (!betAmount || betAmount <= 0) {
      return res.status(400).json({ error: 'Invalid bet amount' })
    }
    
    if (betAmount < minBet) {
      return res.status(400).json({ error: `Minimum bet is ${minBet}` })
    }
    
    if (betAmount > maxBet) {
      return res.status(400).json({ error: `Maximum bet is ${maxBet}` })
    }
    
    if (betAmount > user.balance) {
      return res.status(400).json({ error: 'Insufficient balance' })
    }
    
    if (cashOutAt < minCashOut) {
      return res.status(400).json({ error: `Cash out multiplier must be at least ${minCashOut}` })
    }
    
    if (cashOutAt > maxCashOut) {
      return res.status(400).json({ error: `Cash out multiplier cannot exceed ${maxCashOut}` })
    }
    
    // Generate crash point using configurable curve parameters
    const crashPoint = Math.max(minCashOut, secureRandomFloat() * crashCurveBase + crashCurveOffset)
    const won = cashOutAt <= crashPoint
    
    let payout = won ? Math.floor(betAmount * cashOutAt) : 0
    
    // Apply max payout limit
    if (payout > maxPayout) {
      payout = maxPayout
    }
    
    const newBalance = user.balance - betAmount + payout
    
    // Update user balance
    await prisma.user.update({
      where: { id: user.id },
      data: { balance: newBalance }
    })
    
    res.json({
      crashPoint: Math.round(crashPoint * 100) / 100,
      won,
      payout,
      newBalance,
      multiplier: won ? cashOutAt : 0
    })
  } catch (error) {
    console.error('Crash game error:', error)
    res.status(500).json({ error: 'Game error' })
  }
})

// Get game history
router.get('/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 10
    
    // For now, return empty history since we're focusing on basic functionality
    res.json({
      games: [],
      total: 0
    })
  } catch (error) {
    console.error('History error:', error)
    res.status(500).json({ error: 'Failed to fetch history' })
  }
})

// Get user stats
router.get('/stats', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    
    res.json({
      user: {
        totalWagered: user.totalWagered || 0,
        totalWon: user.totalWon || 0,
        gamesPlayed: user.gamesPlayed || 0,
        balance: user.balance,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin
      },
      gameStats: [],
      recentGames: []
    })
  } catch (error) {
    console.error('Stats error:', error)
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

// Get crash game history
router.get('/crash/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 50
    
    const history = await prisma.crashGameHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: limit
    })
    
    res.json({ history })
  } catch (error) {
    console.error('Crash history error:', error)
    res.status(500).json({ error: 'Failed to fetch crash history' })
  }
})

// Get transaction history
router.get('/transactions', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 10
    
    // For now, return empty transactions since we're focusing on basic functionality
    res.json({
      transactions: [],
      total: 0
    })
  } catch (error) {
    console.error('Transactions error:', error)
    res.status(500).json({ error: 'Failed to fetch transactions' })
  }
})

// Roulette Game History
router.get('/roulette/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 50
    
    // For now, return empty history since roulette game logic isn't implemented yet
    // This will be populated when roulette game functionality is added
    res.json({ history: [] })
  } catch (error) {
    console.error('Roulette history error:', error)
    res.status(500).json({ error: 'Failed to fetch roulette history' })
  }
})

// Poker Game History
router.get('/poker/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 50
    
    // For now, return empty history since poker game logic isn't implemented yet
    // This will be populated when poker game functionality is added
    res.json({ history: [] })
  } catch (error) {
    console.error('Poker history error:', error)
    res.status(500).json({ error: 'Failed to fetch poker history' })
  }
})

// Blackjack Game History
router.get('/blackjack/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 50
    
    // For now, return empty history since blackjack game logic isn't implemented yet
    // This will be populated when blackjack game functionality is added
    res.json({ history: [] })
  } catch (error) {
    console.error('Blackjack history error:', error)
    res.status(500).json({ error: 'Failed to fetch blackjack history' })
  }
})

// Slots Game History
router.get('/slots/history', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user
    const limit = parseInt(req.query.limit as string) || 50
    
    // For now, return empty history since slots game logic isn't implemented yet
    // This will be populated when slots game functionality is added
    res.json({ history: [] })
  } catch (error) {
    console.error('Slots history error:', error)
    res.status(500).json({ error: 'Failed to fetch slots history' })
  }
})

export default router
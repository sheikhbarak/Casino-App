import { Server as SocketIOServer } from 'socket.io'
import { Server as HTTPServer } from 'http'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { secureRandomFloat } from './crypto-utils'

const prisma = new PrismaClient()

interface Player {
  id: number
  email: string
  betAmount: number
  autoCashOut?: number
  cashedOut: boolean
  cashOutAt?: number
  winAmount: number
}

interface GameState {
  phase: 'waiting' | 'flying' | 'crashed'
  multiplier: number
  crashPoint?: number
  startTime?: number
  players: Map<number, Player>
  gameId: string
}

export class CrashGameServer {
  private io: SocketIOServer
  private gameState: GameState
  private gameInterval?: NodeJS.Timeout
  private readonly GAME_DURATION = 10000 // 10 seconds max flight time
  private readonly UPDATE_INTERVAL = 100 // Update every 100ms

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
      }
    })

    this.gameState = {
      phase: 'waiting',
      multiplier: 1.0,
      players: new Map(),
      gameId: this.generateGameId()
    }

    this.setupSocketHandlers()
    this.startGameLoop()
  }

  private generateGameId(): string {
    return `crash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private generateCrashPoint(): number {
    // Enhanced crash point generation with verifiable randomness
    // Using exponential distribution for realistic crash behavior
    const random = secureRandomFloat()
    const crashPoint = Math.max(1.01, Math.pow(random, -0.04))
    return Math.min(crashPoint, 1000) // Cap at 1000x
  }

  private setupSocketHandlers() {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token
        if (!token) {
          return next(new Error('No token provided'))
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: number }
        const user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: { id: true, email: true, balance: true }
        })

        if (!user) {
          return next(new Error('User not found'))
        }

        socket.data.user = user
        next()
      } catch (error) {
        next(new Error('Authentication failed'))
      }
    })

    this.io.on('connection', (socket) => {
      console.log(`User ${socket.data.user.email} connected to crash game`)

      // Send current game state
      socket.emit('gameState', {
        phase: this.gameState.phase,
        multiplier: this.gameState.multiplier,
        players: Array.from(this.gameState.players.values()).map(p => ({
          email: p.email,
          betAmount: p.betAmount,
          autoCashOut: p.autoCashOut,
          cashedOut: p.cashedOut,
          cashOutAt: p.cashOutAt
        })),
        gameId: this.gameState.gameId
      })

      socket.on('placeBet', async (data) => {
        await this.handlePlaceBet(socket, data)
      })

      socket.on('cashOut', async () => {
        await this.handleCashOut(socket)
      })

      socket.on('disconnect', () => {
        console.log(`User ${socket.data.user.email} disconnected`)
        this.gameState.players.delete(socket.data.user.id)
        this.broadcastGameState()
      })
    })
  }

  private async handlePlaceBet(socket: any, data: { betAmount: number, autoCashOut?: number }) {
    const user = socket.data.user
    const { betAmount, autoCashOut } = data

    if (this.gameState.phase !== 'waiting') {
      socket.emit('error', 'Cannot place bet during active game')
      return
    }

    if (betAmount <= 0 || betAmount > user.balance) {
      socket.emit('error', 'Invalid bet amount')
      return
    }

    if (autoCashOut && autoCashOut < 1.01) {
      socket.emit('error', 'Auto cash out must be at least 1.01x')
      return
    }

    // Update user balance
    await prisma.user.update({
      where: { id: user.id },
      data: { balance: user.balance - betAmount }
    })

    // Add player to game
    this.gameState.players.set(user.id, {
      id: user.id,
      email: user.email,
      betAmount,
      autoCashOut,
      cashedOut: false,
      winAmount: 0
    })

    socket.emit('betPlaced', { betAmount, autoCashOut })
    this.broadcastGameState()

    // Start game if this is the first bet and we're waiting
    if (this.gameState.players.size === 1) {
      setTimeout(() => this.startGame(), 3000) // 3 second countdown
    }
  }

  private async handleCashOut(socket: any) {
    const user = socket.data.user
    const player = this.gameState.players.get(user.id)

    if (!player || player.cashedOut || this.gameState.phase !== 'flying') {
      socket.emit('error', 'Cannot cash out')
      return
    }

    await this.cashOutPlayer(player)
    socket.emit('cashedOut', { 
      multiplier: this.gameState.multiplier,
      winAmount: player.winAmount 
    })
    this.broadcastGameState()
  }

  private async cashOutPlayer(player: Player) {
    player.cashedOut = true
    player.cashOutAt = this.gameState.multiplier
    player.winAmount = Math.floor(player.betAmount * this.gameState.multiplier)

    // Update user balance
    await prisma.user.update({
      where: { id: player.id },
      data: { balance: { increment: player.winAmount } }
    })

    // Save to database
    await this.saveGameResult(player, true)
  }

  private startGame() {
    if (this.gameState.players.size === 0) return

    this.gameState.phase = 'flying'
    this.gameState.multiplier = 1.0
    this.gameState.crashPoint = this.generateCrashPoint()
    this.gameState.startTime = Date.now()

    console.log(`Starting crash game with crash point: ${this.gameState.crashPoint?.toFixed(2)}x`)

    this.gameInterval = setInterval(() => {
      this.updateGame()
    }, this.UPDATE_INTERVAL)

    this.broadcastGameState()
  }

  private updateGame() {
    if (this.gameState.phase !== 'flying' || !this.gameState.startTime || !this.gameState.crashPoint) {
      return
    }

    const elapsed = Date.now() - this.gameState.startTime
    const progress = elapsed / this.GAME_DURATION
    
    // Calculate current multiplier based on crash point and time
    this.gameState.multiplier = 1 + (this.gameState.crashPoint - 1) * Math.min(progress, 1)

    // Check for auto cash outs
    for (const player of this.gameState.players.values()) {
      if (!player.cashedOut && player.autoCashOut && this.gameState.multiplier >= player.autoCashOut) {
        this.cashOutPlayer(player)
      }
    }

    // Check if we've reached the crash point
    if (this.gameState.multiplier >= this.gameState.crashPoint) {
      this.crashGame()
      return
    }

    this.broadcastGameState()
  }

  private async crashGame() {
    this.gameState.phase = 'crashed'
    this.gameState.multiplier = this.gameState.crashPoint!

    if (this.gameInterval) {
      clearInterval(this.gameInterval)
    }

    // Handle all remaining players (they lose)
    for (const player of this.gameState.players.values()) {
      if (!player.cashedOut) {
        await this.saveGameResult(player, false)
      }
    }

    this.broadcastGameState()

    // Start new game after 5 seconds
    setTimeout(() => {
      this.resetGame()
    }, 5000)
  }

  private async saveGameResult(player: Player, isWin: boolean) {
    await prisma.crashGameHistory.create({
      data: {
        userId: player.id,
        betAmount: player.betAmount,
        winAmount: isWin ? player.winAmount : 0,
        multiplier: player.cashOutAt || 0,
        isWin,
        crashPoint: this.gameState.crashPoint!,
        cashOutAt: player.cashOutAt || 0
      }
    })

    // Create transaction record
    await prisma.transaction.create({
      data: {
        userId: player.id,
        type: isWin ? 'GAME_WIN' : 'GAME_LOSS',
        amount: isWin ? player.winAmount : -player.betAmount,
        balanceBefore: 0, // Will be updated with actual balance
        balanceAfter: 0,  // Will be updated with actual balance
        description: `Crash game ${isWin ? 'win' : 'loss'}`,
        reference: this.gameState.gameId
      }
    })
  }

  private resetGame() {
    this.gameState = {
      phase: 'waiting',
      multiplier: 1.0,
      players: new Map(),
      gameId: this.generateGameId()
    }
    this.broadcastGameState()
  }

  private broadcastGameState() {
    this.io.emit('gameState', {
      phase: this.gameState.phase,
      multiplier: this.gameState.multiplier,
      crashPoint: this.gameState.phase === 'crashed' ? this.gameState.crashPoint : undefined,
      players: Array.from(this.gameState.players.values()).map(p => ({
        email: p.email,
        betAmount: p.betAmount,
        autoCashOut: p.autoCashOut,
        cashedOut: p.cashedOut,
        cashOutAt: p.cashOutAt,
        winAmount: p.winAmount
      })),
      gameId: this.gameState.gameId
    })
  }

  private startGameLoop() {
    // Continuous game loop - start new games automatically
    setInterval(() => {
      if (this.gameState.phase === 'waiting' && this.gameState.players.size > 0) {
        this.startGame()
      }
    }, 1000)
  }
}
import { useState, useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'
import { soundEffects } from '../utils/soundEffects'
import Tooltip from '../components/Tooltip'
import LoadingState from '../components/LoadingState'
import ErrorMessage from '../components/ErrorMessage'

interface Player {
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
  players: Player[]
  gameId: string
}

interface CrashHistory {
  id: number
  betAmount: number
  winAmount: number
  multiplier: number
  isWin: boolean
  crashPoint: number
  cashOutAt: number
  createdAt: string
}

export default function Crash() {
  const [betAmount, setBetAmount] = useState(1000) // in cents
  const [autoCashOut, setAutoCashOut] = useState<number | undefined>(2.0)
  const [gameState, setGameState] = useState<GameState>({
    phase: 'waiting',
    multiplier: 1.0,
    players: [],
    gameId: ''
  })
  const [hasBet, setHasBet] = useState(false)
  const [canCashOut, setCanCashOut] = useState(false)
  const [history, setHistory] = useState<CrashHistory[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isPlacingBet, setIsPlacingBet] = useState(false)
  const [isCashingOut, setIsCashingOut] = useState(false)
  
  const socketRef = useRef<Socket | null>(null)
  const { user, refresh } = useAuth()

  // Initialize sound effects
  useEffect(() => {
    // Sound effects are already initialized as a singleton
    return () => {
      // Cleanup handled by the singleton
    }
  }, [])

  useEffect(() => {
    if (!user) return

    // Get auth token from cookies
    const token = document.cookie
      .split('; ')
      .find(row => row.startsWith('token='))
      ?.split('=')[1]

    if (!token) return

    // Initialize WebSocket connection
    socketRef.current = io('http://localhost:4000', {
      auth: { token }
    })

    const socket = socketRef.current

    socket.on('connect', () => {
      console.log('Connected to crash game server')
      setError(null)
    })

    socket.on('gameState', (state: GameState) => {
      setGameState(state)
      
      // Check if current user has bet and can cash out
      const userPlayer = state.players.find(p => p.email === user.email)
      setHasBet(!!userPlayer)
      setCanCashOut(!!userPlayer && !userPlayer.cashedOut && state.phase === 'flying')
    })

    socket.on('betPlaced', () => {
      setHasBet(true)
      setIsPlacingBet(false)
      refresh() // Update balance
    })

    socket.on('cashedOut', (data: { multiplier: number, winAmount: number }) => {
      setCanCashOut(false)
      setIsCashingOut(false)
      setError(`Cashed out at ${data.multiplier.toFixed(2)}x! Won $${data.winAmount.toFixed(2)}`)
      
      // Play win sound
      soundEffects.play('win')
      
      refresh() // Update balance
    })

    socket.on('crashed', () => {
      // Play crash sound if user had a bet and didn't cash out
      if (hasBet && canCashOut) {
        soundEffects.play('loss')
      }
    })

    socket.on('error', (errorMsg: string) => {
      setError(errorMsg)
      setIsPlacingBet(false)
      setIsCashingOut(false)
    })

    socket.on('disconnect', () => {
      console.log('Disconnected from crash game server')
    })

    return () => {
      socket.disconnect()
    }
  }, [user, refresh])

  useEffect(() => {
    // Reset bet state when game resets
    if (gameState.phase === 'waiting') {
      setHasBet(false)
      setCanCashOut(false)
      setError(null)
    }
  }, [gameState.phase])

  useEffect(() => {
    // Load game history when component mounts
    const loadHistory = async () => {
      try {
        const response = await api('/api/games/crash/history')
        setHistory(response.history || [])
      } catch (error) {
        console.error('Failed to load history:', error)
        setHistory([])
      }
    }

    if (user) {
      loadHistory()
    }
  }, [user])

  const placeBet = async () => {
    if (!socketRef.current || !user || betAmount > user.balance || isPlacingBet) return
    
    setIsPlacingBet(true)
    setError(null)
    
    try {
      // Play click sound
      soundEffects.play('click')
      
      socketRef.current.emit('placeBet', {
        betAmount,
        autoCashOut: autoCashOut || undefined
      })
    } catch (err) {
      setError('Failed to place bet. Please try again.')
      setIsPlacingBet(false)
    }
  }

  const cashOut = async () => {
    if (!socketRef.current || !canCashOut || isCashingOut) return
    
    setIsCashingOut(true)
    
    try {
      // Play cash out sound
      soundEffects.play('cashout')
      
      socketRef.current.emit('cashOut')
    } catch (err) {
      setError('Failed to cash out. Please try again.')
      setIsCashingOut(false)
    }
  }

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
          🚀 Crash Game
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Watch the multiplier rise and cash out before it crashes! Real-time multiplayer action.
        </p>
      </div>

      {/* Main Game Area */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Game Display */}
        <div className="lg:col-span-2 space-y-6">
          {/* Multiplier Display */}
          <div className="card-modern p-8 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-600/10 to-purple-600/10"></div>
            <div className="relative z-10">
              {gameState.phase === 'waiting' && (
                <div className="space-y-4">
                  <div className="text-2xl text-gray-400">Waiting for next round...</div>
                  <div className="w-16 h-16 mx-auto border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
              
              {gameState.phase === 'flying' && (
                <div className="space-y-4">
                  <div className="text-6xl md:text-8xl font-bold text-green-400 pulse-glow">
                    {gameState.multiplier.toFixed(2)}x
                  </div>
                  <div className="text-xl text-gray-300">🚀 Flying...</div>
                </div>
              )}
              
              {gameState.phase === 'crashed' && (
                <div className="space-y-4">
                  <div className="text-6xl md:text-8xl font-bold text-red-400">
                    {gameState.crashPoint?.toFixed(2)}x
                  </div>
                  <div className="text-xl text-red-400">💥 CRASHED!</div>
                </div>
              )}
            </div>
          </div>

          {/* Game History Chart */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4" />
              </svg>
              Game History
            </h3>
            <div className="h-64 bg-gray-800/50 rounded-lg p-4 flex items-center justify-center">
              {history.length > 0 ? (
                <div className="w-full h-full">
                  <svg viewBox="0 0 400 200" className="w-full h-full">
                    <defs>
                      <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#3b82f6" />
                        <stop offset="100%" stopColor="#8b5cf6" />
                      </linearGradient>
                    </defs>
                    <polyline
                      fill="none"
                      stroke="url(#lineGradient)"
                      strokeWidth="2"
                      points={history.slice(-20).map((game, index) => 
                        `${index * 20},${200 - (game.crashPoint * 20)}`
                      ).join(' ')}
                    />
                    {history.slice(-20).map((game, index) => (
                      <circle
                        key={index}
                        cx={index * 20}
                        cy={200 - (game.crashPoint * 20)}
                        r="3"
                        fill={game.isWin ? "#10b981" : "#ef4444"}
                      />
                    ))}
                  </svg>
                </div>
              ) : (
                <div className="text-gray-500">No game history yet</div>
              )}
            </div>
          </div>
        </div>

        {/* Controls & Info */}
        <div className="space-y-6">
          {/* Error Message */}
          {error && (
            <ErrorMessage 
              error={error} 
              onDismiss={() => setError(null)}
              onRetry={() => {
                setError(null)
                if (gameState.phase === 'waiting' && !hasBet) {
                  placeBet()
                }
              }}
            />
          )}

          {/* Betting Controls */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              Place Your Bet
            </h3>
            
            <div className="space-y-4">
              <div>
                <Tooltip content="Enter the amount you want to bet. Minimum bet is $0.01">
                  <label className="block text-sm font-medium text-gray-300 mb-2 cursor-help">
                    Bet Amount
                    <span className="ml-1 text-blue-400">ⓘ</span>
                  </label>
                </Tooltip>
                <input
                  type="number"
                  value={betAmount / 100}
                  onChange={(e) => setBetAmount(Number(e.target.value) * 100)}
                  className="input-modern"
                  placeholder="Enter bet amount"
                  min="0.01"
                  step="0.01"
                />
                {user && betAmount > user.balance && (
                  <p className="text-red-400 text-sm mt-1">
                    Insufficient balance. You have ${(user.balance / 100).toFixed(2)}
                  </p>
                )}
              </div>

              <div>
                <Tooltip content="Automatically cash out when the multiplier reaches this value. Leave empty to manually cash out.">
                  <label className="block text-sm font-medium text-gray-300 mb-2 cursor-help">
                    Auto Cash Out (Optional)
                    <span className="ml-1 text-blue-400">ⓘ</span>
                  </label>
                </Tooltip>
                <input
                  type="number"
                  value={autoCashOut}
                  onChange={(e) => setAutoCashOut(Number(e.target.value))}
                  className="input-modern"
                  placeholder="Auto cash out at (optional)"
                  min="1.01"
                  step="0.01"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {canCashOut ? (
                  <Tooltip content="Click to cash out at the current multiplier">
                    <button
                      onClick={cashOut}
                      disabled={isCashingOut}
                      className="btn-success col-span-2 text-lg py-4 relative"
                    >
                      {isCashingOut ? (
                        <LoadingState size="small" text="Cashing out..." />
                      ) : (
                        '💰 Cash Out'
                      )}
                    </button>
                  </Tooltip>
                ) : (
                  <Tooltip content={
                    hasBet 
                      ? "Your bet is placed! Wait for the round to start or cash out when flying."
                      : gameState.phase === 'flying'
                      ? "Round in progress. Wait for the next round to place a bet."
                      : "Place your bet before the round starts!"
                  }>
                    <button
                      onClick={placeBet}
                      disabled={hasBet || gameState.phase === 'flying' || isPlacingBet || !user || betAmount > user.balance}
                      className="btn-primary col-span-2 text-lg py-4 disabled:opacity-50 disabled:cursor-not-allowed relative"
                    >
                      {isPlacingBet ? (
                        <LoadingState size="small" text="Placing bet..." />
                      ) : hasBet ? (
                        '✅ Bet Placed'
                      ) : (
                        '🎯 Place Bet'
                      )}
                    </button>
                  </Tooltip>
                )}
              </div>

              {/* Quick Bet Buttons */}
               <div className="grid grid-cols-4 gap-2">
                 {[1, 5, 10, 25].map((amount) => (
                   <button
                     key={amount}
                     onClick={() => setBetAmount(amount * 100)}
                     className="btn-secondary text-sm py-2"
                   >
                     ${amount}
                   </button>
                 ))}
               </div>
            </div>
          </div>

          {/* Live Players */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
              </svg>
              Live Players ({gameState.players.length})
            </h3>
            
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {gameState.players.length > 0 ? (
                gameState.players.map((player, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center p-3 bg-gray-800/50 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${player.cashedOut ? 'bg-green-400' : 'bg-blue-400'}`}></div>
                      <span className="text-sm font-medium">{player.email.split('@')[0]}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold">${player.betAmount.toFixed(2)}</div>
                      {player.cashedOut && player.cashOutAt && (
                        <div className="text-xs text-green-400">{player.cashOutAt.toFixed(2)}x</div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-4">
                  No players in this round
                </div>
              )}
            </div>
          </div>

          {/* Game Stats */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4" />
              </svg>
              Your Stats
            </h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                <div className="text-2xl font-bold text-blue-400">{history.length}</div>
                <div className="text-xs text-gray-400">Games Played</div>
              </div>
              <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                <div className="text-2xl font-bold text-green-400">
                  {history.filter(h => h.isWin).length}
                </div>
                <div className="text-xs text-gray-400">Wins</div>
              </div>
              <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                <div className="text-2xl font-bold text-purple-400">
                  {history.length > 0 ? 
                    `${((history.filter(h => h.isWin).length / history.length) * 100).toFixed(1)}%` : 
                    '0%'
                  }
                </div>
                <div className="text-xs text-gray-400">Win Rate</div>
              </div>
              <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-400">
                  {history.length > 0 ? 
                    `${Math.max(...history.map(h => h.crashPoint)).toFixed(2)}x` : 
                    '0x'
                  }
                </div>
                <div className="text-xs text-gray-400">Best Crash</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg fade-in">
          {error}
        </div>
      )}
    </div>
  )
}
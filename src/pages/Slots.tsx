import { useState, useEffect } from 'react'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'
import { soundEffects } from '../utils/soundEffects'
import Tooltip from '../components/Tooltip'
import LoadingState from '../components/LoadingState'
import ErrorMessage from '../components/ErrorMessage'

interface SlotsResult {
  grid: string[][]
  winningLines: { line: number[][], symbol: string, multiplier: number }[]
  totalMultiplier: number
  win: number
  balance: number
}

interface SlotsHistory {
  id: number
  betAmount: number
  winAmount: number
  totalMultiplier: number
  isWin: boolean
  createdAt: string
}

export default function Slots() {
  const [bet, setBet] = useState(10)
  const [result, setResult] = useState<SlotsResult | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [history, setHistory] = useState<SlotsHistory[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [displayGrid, setDisplayGrid] = useState<string[][]>([
    ['🍎', '🍊', '🍋'],
    ['🍇', '🍒', '⭐'],
    ['💎', '🔔', '🍎']
  ])
  const [animationPhase, setAnimationPhase] = useState<'idle' | 'spinning' | 'stopping'>('idle')
  const { user, refresh } = useAuth()

  // Load slots history on component mount when user is authenticated
  useEffect(() => {
    if (user) {
      loadHistory()
    }
  }, [user])

  async function loadHistory() {
    try {
      setError(null)
      const res = await api('/api/games/slots/history')
      setHistory(res.history || [])
    } catch (e) {
      console.error('Failed to load history:', e)
      setError('Failed to load game history')
    }
  }

  // Animation effect for spinning reels
  useEffect(() => {
    let interval: number
    
    if (animationPhase === 'spinning') {
      interval = setInterval(() => {
        const symbols = ['🍎', '🍊', '🍋', '🍇', '🍒', '⭐', '💎', '🔔']
        const newGrid = Array(3).fill(null).map(() => 
          Array(3).fill(null).map(() => 
            symbols[Math.floor(Math.random() * symbols.length)]
          )
        )
        setDisplayGrid(newGrid)
      }, 100)
    }
    
    return () => clearInterval(interval)
  }, [animationPhase])

  async function spin() {
    if (!user || bet > user.balance) {
      setError(!user ? 'Please log in to play' : 'Insufficient balance')
      return
    }
    
    setSpinning(true)
    setAnimationPhase('spinning')
    setResult(null)
    setError(null)
    
    // Play spin sound
    soundEffects.play('click')
    
    try {
      // Simulate spinning duration
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      const res = await api('/api/games/slots', { method: 'POST', body: JSON.stringify({ bet }) })
      
      setAnimationPhase('stopping')
      setDisplayGrid(res.grid)
      setResult(res)
      
      // Play win/loss sound
      if (res.win > 0) {
        soundEffects.play('win')
      } else {
        soundEffects.play('loss')
      }
      
      await refresh()
      await loadHistory() // Refresh history after each spin
      
      // Brief pause before showing results
      setTimeout(() => {
        setAnimationPhase('idle')
      }, 500)
      
    } catch (e) {
      console.error(e)
      setError('Failed to spin. Please try again.')
      setAnimationPhase('idle')
    }
    
    setSpinning(false)
  }

  const isWinningPosition = (row: number, col: number): boolean => {
    if (!result?.winningLines) return false
    return result.winningLines.some(winLine => 
      winLine.line.some(([r, c]) => r === row && c === col)
    )
  }

  const quickBetAmounts = [1, 5, 10, 25, 50]

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
          🎰 Slot Machine
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Spin the reels and match symbols to win big! Get three in a row for massive payouts.
        </p>
      </div>

      {/* Main Game Area */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Game Display */}
        <div className="lg:col-span-2 space-y-6">
          {/* Slot Machine */}
          <div className="card-modern p-8 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-yellow-600/10 to-orange-600/10"></div>
            <div className="relative z-10">
              {/* Machine Frame */}
              <div className="bg-gradient-to-b from-gray-800 to-gray-900 rounded-xl p-6 border-4 border-yellow-500/30 shadow-2xl">
                {/* Screen */}
                <div className="bg-black rounded-lg p-4 mb-6 border-2 border-gray-700">
                  {/* 3x3 Grid */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {displayGrid.map((row, rowIndex) =>
                      row.map((symbol, colIndex) => (
                        <div
                          key={`${rowIndex}-${colIndex}`}
                          className={`
                            aspect-square bg-gray-800 rounded-lg flex items-center justify-center text-4xl md:text-5xl
                            transition-all duration-300 border-2 relative overflow-hidden
                            ${animationPhase === 'spinning' ? 'animate-pulse scale-110' : ''}
                            ${isWinningPosition(rowIndex, colIndex) ? 'border-yellow-400 bg-yellow-900/50 shadow-lg shadow-yellow-400/50 pulse-glow' : 'border-gray-600'}
                          `}
                        >
                          <span className={`${animationPhase === 'spinning' ? 'blur-sm' : ''} transition-all duration-200`}>
                            {symbol}
                          </span>
                          {isWinningPosition(rowIndex, colIndex) && (
                            <div className="absolute inset-0 bg-yellow-400/20 rounded-lg animate-pulse"></div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                  
                  {/* Winning Lines Display */}
                  {result && result.winningLines.length > 0 && (
                    <div className="text-center mb-4 fade-in">
                      <div className="text-yellow-400 text-sm font-bold mb-2">🎉 WINNING LINES 🎉</div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {result.winningLines.map((winLine, index) => (
                          <div key={index} className="bg-yellow-900/50 border border-yellow-400 rounded-lg px-3 py-1 text-sm font-bold">
                            {winLine.symbol} × {winLine.multiplier}x
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Results Display */}
                  {result && (
                    <div className="text-center fade-in">
                      <div className={`text-3xl font-bold mb-2 ${result.win > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.win > 0 ? `+$${result.win}` : `-$${bet}`}
                      </div>
                      {result.win > 0 && (
                        <div className="text-yellow-400 text-lg font-bold">
                          Total Multiplier: {result.totalMultiplier}x
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                {/* Machine Details */}
                <div className="text-center">
                  <div className="text-yellow-400 font-bold text-lg mb-2">🎰 LUCKY SLOTS 🎰</div>
                  <div className="text-gray-400 text-sm">Match 3 symbols in a row to win!</div>
                </div>
              </div>
            </div>
          </div>

          {/* Paytable */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              Symbol Paytable
            </h3>
            <div className="grid grid-cols-4 gap-4">
              {[
                ['💎', 20], ['⭐', 15], ['🔔', 10], ['🍒', 8],
                ['🍇', 6], ['🍋', 4], ['🍊', 3], ['🍎', 2]
              ].map(([symbol, mult]) => (
                <div key={symbol as string} className="text-center p-3 bg-gray-800/50 rounded-lg">
                  <div className="text-3xl mb-1">{symbol}</div>
                  <div className="text-yellow-400 font-bold">{mult}x</div>
                </div>
              ))}
            </div>
          </div>

          {/* Game Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-blue-400">{history.length}</div>
              <div className="text-xs text-gray-400">Total Spins</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-green-400">
                {history.filter(h => h.isWin).length}
              </div>
              <div className="text-xs text-gray-400">Wins</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-purple-400">
                {history.length > 0 ? 
                  `${((history.filter(h => h.isWin).length / history.length) * 100).toFixed(1)}%` : 
                  '0%'
                }
              </div>
              <div className="text-xs text-gray-400">Win Rate</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-yellow-400">
                {history.length > 0 ? 
                  `${Math.max(...history.map(h => h.totalMultiplier)).toFixed(0)}x` : 
                  '0x'
                }
              </div>
              <div className="text-xs text-gray-400">Best Multiplier</div>
            </div>
          </div>

          {/* History Toggle */}
          <div className="text-center">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="btn-secondary"
            >
              {showHistory ? 'Hide History' : 'Show History'}
            </button>
          </div>

          {/* History Panel */}
          {showHistory && (
            <div className="card-modern p-6 slide-up">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4" />
                </svg>
                Spin History
              </h3>
              <div className="max-h-96 overflow-y-auto space-y-3">
                {history.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    No spins yet. Start playing to see your history!
                  </div>
                ) : (
                  history.map((item) => (
                    <div 
                      key={item.id} 
                      className={`p-4 rounded-lg border-l-4 ${
                        item.isWin ? 'border-green-400 bg-green-900/20' : 'border-red-400 bg-red-900/20'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-lg">
                            🎰 Spin #{item.id}
                          </div>
                          <div className="text-sm text-gray-400">
                            Bet: ${item.betAmount} • 
                            {item.isWin ? ` Won: $${item.winAmount}` : ' Lost'}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(item.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className={`text-lg font-bold ${item.isWin ? 'text-green-400' : 'text-red-400'}`}>
                          {item.totalMultiplier}x
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="space-y-6">
          {/* Error Message */}
          {error && (
            <ErrorMessage 
              error={error} 
              onDismiss={() => setError(null)}
              onRetry={() => {
                setError(null)
                if (!spinning) {
                  spin()
                }
              }}
            />
          )}

          {/* Bet Amount */}
          <div className="card-modern p-6">
            <Tooltip content="Set your bet amount. Higher bets mean higher potential winnings but also higher risk.">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2 cursor-help">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
                Bet Amount
                <span className="ml-1 text-blue-400">ⓘ</span>
              </h3>
            </Tooltip>
            
            <div className="space-y-4">
              <div className="grid grid-cols-5 gap-2">
                {quickBetAmounts.map(amount => (
                  <button
                    key={amount}
                    onClick={() => setBet(amount)}
                    disabled={spinning}
                    className={`btn-secondary text-sm py-2 ${
                      bet === amount ? 'bg-yellow-600 text-white' : ''
                    } disabled:opacity-50`}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
              
              <input 
                type="number" 
                value={bet} 
                onChange={e => setBet(Number(e.target.value))}
                className="input-modern"
                min="1"
                max={user?.balance || 0}
                disabled={spinning}
                placeholder="Custom amount"
              />
              
              <div className="text-sm text-gray-400">
                Balance: ${user?.balance || 0}
              </div>
            </div>
          </div>

          {/* Spin Button */}
          <Tooltip content={
            !user ? "Please log in to play" :
            bet > user.balance ? "Insufficient balance" :
            "Click to spin the reels and see if you win!"
          }>
            <button 
              onClick={spin}
              disabled={spinning || !user || bet > user.balance}
              className="btn-primary w-full text-xl py-6 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 relative"
            >
              {spinning ? (
                <LoadingState 
                  size="medium" 
                  text="Spinning..." 
                  className="text-white"
                />
              ) : (
                `🎰 SPIN - $${bet}`
              )}
            </button>
          </Tooltip>

          {/* Game Rules */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              How to Play
            </h3>
            
            <div className="space-y-3 text-sm text-gray-300">
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>Match 3 symbols in any row to win</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>Higher value symbols give bigger multipliers</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>Multiple winning lines multiply your payout</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>💎 Diamond is the highest paying symbol</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
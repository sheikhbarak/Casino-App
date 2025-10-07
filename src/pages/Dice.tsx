import { useState, useEffect } from 'react'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'
import { soundEffects } from '../utils/soundEffects'
import Tooltip from '../components/Tooltip'
import LoadingState from '../components/LoadingState'
import ErrorMessage from '../components/ErrorMessage'

interface DiceResult {
  roll: number
  win: number
  balance: number
  won: boolean
  multiplier: number
}

interface DiceHistoryItem {
  id: number
  rollResult: number
  target: number
  isOver: boolean
  betAmount: number
  winAmount: number
  isWin: boolean
  multiplier: number
  createdAt: string
}

export default function Dice() {
  const [bet, setBet] = useState(10)
  const [target, setTarget] = useState(50)
  const [over, setOver] = useState(true)
  const [result, setResult] = useState<DiceResult | null>(null)
  const [rolling, setRolling] = useState(false)
  const [history, setHistory] = useState<DiceHistoryItem[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { user, refresh } = useAuth()

  const multiplier = over ? (100 / (100 - target)) : (100 / target)
  const winChance = over ? (100 - target) : target

  // Load dice history on component mount when user is authenticated
  useEffect(() => {
    if (user) {
      loadHistory()
    }
  }, [user])

  async function loadHistory() {
    try {
      const res = await api('/api/games/dice/history')
      setHistory(res.history || [])
    } catch (e) {
      console.error('Failed to load history:', e)
      setError('Failed to load game history')
    }
  }

  async function rollDice() {
    if (!user || rolling || bet > user.balance) return
    
    setRolling(true)
    setError(null)
    setResult(null)
    
    // Play roll sound
    soundEffects.play('roll')
    
    try {
      const res = await api('/api/games/dice/roll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bet: bet * 100, target, over })
      })
      
      setResult(res)
      
      // Play win or loss sound
      if (res.won) {
        soundEffects.play('win')
      } else {
        soundEffects.play('loss')
      }
      
      refresh()
      loadHistory()
    } catch (error: any) {
      setError(error.message || 'Failed to roll dice')
    } finally {
      setRolling(false)
    }
  }

  const quickBetAmounts = [5, 10, 25, 50, 100]

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">
          🎲 Dice Game
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Roll the dice and predict if it will be over or under your target number!
        </p>
      </div>

      {/* Main Game Area */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Game Display */}
        <div className="lg:col-span-2 space-y-6">
          {/* Dice Display */}
          <div className="card-modern p-8 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-green-600/10 to-blue-600/10"></div>
            <div className="relative z-10">
              <div className="text-8xl md:text-9xl mb-6">
                {rolling ? (
                  <div className="animate-spin">🎲</div>
                ) : result ? (
                  <div className="fade-in">{result.roll}</div>
                ) : (
                  '🎲'
                )}
              </div>
              
              {result && (
                <div className="space-y-4 fade-in">
                  <div className={`text-3xl font-bold ${result.win > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {result.win > 0 ? `+$${(result.win / 100).toFixed(2)}` : `-$${(bet / 100).toFixed(2)}`}
                  </div>
                  <div className="text-lg text-gray-300">
                    Rolled {result.roll} (needed {over ? '>' : '<'} {target})
                  </div>
                  <div className="text-sm text-gray-400">
                    Multiplier: {result.multiplier.toFixed(2)}x
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Game Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-blue-400">{history.length}</div>
              <div className="text-xs text-gray-400">Total Rolls</div>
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
                  `${Math.max(...history.map(h => h.multiplier)).toFixed(2)}x` : 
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
                Roll History
              </h3>
              <div className="max-h-96 overflow-y-auto space-y-3">
                {history.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    No rolls yet. Start playing to see your history!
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
                            🎲 {item.rollResult} ({item.isOver ? 'Over' : 'Under'} {item.target})
                          </div>
                          <div className="text-sm text-gray-400">
                            Bet: ${(item.betAmount / 100).toFixed(2)} • 
                            {item.isWin ? ` Won: $${(item.winAmount / 100).toFixed(2)}` : ' Lost'}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(item.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className={`text-lg font-bold ${item.isWin ? 'text-green-400' : 'text-red-400'}`}>
                          {item.multiplier.toFixed(2)}x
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
                if (!rolling) {
                  rollDice()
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
                    onClick={() => setBet(amount * 100)}
                    className={`btn-secondary text-sm py-2 ${
                      bet === amount * 100 ? 'bg-blue-600 text-white' : ''
                    }`}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
              
              <input 
                type="number" 
                value={bet / 100}
                onChange={e => setBet(Math.round(Number(e.target.value) * 100))}
                className="input-modern"
                min="0.01"
                max={(user?.balance || 0) / 100}
                step="0.01"
                placeholder="Custom amount"
              />
              
              <div className="text-sm text-gray-400">
                Balance: ${((user?.balance || 0) / 100).toFixed(2)}
              </div>
            </div>
          </div>

          {/* Target Number */}
          <div className="card-modern p-6">
            <Tooltip content="Choose the target number for your dice roll. The dice will roll a number between 1-100.">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2 cursor-help">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Target Number: {target}
                <span className="ml-1 text-blue-400">ⓘ</span>
              </h3>
            </Tooltip>
            
            <div className="space-y-4">
              <input 
                type="range" 
                value={target} 
                onChange={e => setTarget(Number(e.target.value))}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
                min="1"
                max="99"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>1</span>
                <span>50</span>
                <span>99</span>
              </div>
            </div>
          </div>

          {/* Over/Under Selection */}
          <div className="card-modern p-6">
            <Tooltip content="Choose whether you want the dice to roll over or under your target number. Different choices affect your win probability and multiplier.">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2 cursor-help">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                </svg>
                Bet Type
                <span className="ml-1 text-blue-400">ⓘ</span>
              </h3>
            </Tooltip>
            
            <div className="grid grid-cols-2 gap-3">
              <Tooltip content={`Win if dice rolls under ${target}. Win chance: ${target}%`}>
                <button 
                  onClick={() => setOver(false)}
                  className={`py-3 px-4 rounded-lg font-medium transition-all ${
                    !over ? 'btn-primary' : 'btn-secondary'
                  }`}
                >
                  Under {target}
                </button>
              </Tooltip>
              <Tooltip content={`Win if dice rolls over ${target}. Win chance: ${100 - target}%`}>
                <button 
                  onClick={() => setOver(true)}
                  className={`py-3 px-4 rounded-lg font-medium transition-all ${
                    over ? 'btn-primary' : 'btn-secondary'
                  }`}
                >
                  Over {target}
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Win Probability */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4" />
              </svg>
              Game Info
            </h3>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                  <div className="text-2xl font-bold text-green-400">{winChance.toFixed(1)}%</div>
                  <div className="text-xs text-gray-400">Win Chance</div>
                </div>
                <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-400">{multiplier.toFixed(2)}x</div>
                  <div className="text-xs text-gray-400">Multiplier</div>
                </div>
              </div>
              
              <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                <div className="text-xl font-bold text-yellow-400">
                  ${((bet * multiplier) / 100).toFixed(2)}
                </div>
                <div className="text-xs text-gray-400">Potential Win</div>
              </div>
            </div>
          </div>
          
          {/* Roll Button */}
          <Tooltip content={
            !user ? "Please log in to play" :
            bet > user.balance ? "Insufficient balance" :
            "Click to roll the dice and see if you win!"
          }>
            <button 
              onClick={rollDice}
              disabled={rolling || !user || bet > user.balance}
              className="btn-success w-full text-lg py-4 disabled:opacity-50 disabled:cursor-not-allowed relative"
            >
              {rolling ? (
                <LoadingState 
                  size="small" 
                  text="Rolling..." 
                  className="text-white"
                />
              ) : (
                `🎲 Roll Dice ($${(bet / 100).toFixed(2)})`
              )}
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}
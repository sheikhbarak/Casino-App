import { useState, useEffect } from 'react'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'
import { soundEffects } from '../utils/soundEffects'
import Tooltip from '../components/Tooltip'
import LoadingState from '../components/LoadingState'
import ErrorMessage from '../components/ErrorMessage'

interface Bet {
  type: 'number' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'dozen1' | 'dozen2' | 'dozen3' | 'column1' | 'column2' | 'column3'
  value: number | string
  amount: number
  payout: number
}

interface RouletteResult {
  winningNumber: number
  color: 'red' | 'black' | 'green'
  winningBets: Bet[]
  totalWin: number
  balance: number
}

interface RouletteHistory {
  id: number
  winningNumber: number
  totalBet: number
  totalWin: number
  bets: Bet[]
  createdAt: string
}

const redNumbers = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]

export default function Roulette() {
  const [bets, setBets] = useState<Bet[]>([])
  const [betAmount, setBetAmount] = useState(10)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<RouletteResult | null>(null)
  const [history, setHistory] = useState<RouletteHistory[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [winningNumber, setWinningNumber] = useState<number | null>(null)
  const [ballPosition, setBallPosition] = useState(0)
  const { user, refresh } = useAuth()

  useEffect(() => {
    if (user) {
      loadHistory()
    }
  }, [user])

  async function loadHistory() {
    try {
      setError(null)
      const res = await api('/api/games/roulette/history')
      setHistory(res.history || [])
    } catch (e) {
      console.error('Failed to load history:', e)
      setError('Failed to load game history')
    }
  }

  function getNumberColor(num: number): 'red' | 'black' | 'green' {
    if (num === 0) return 'green'
    return redNumbers.includes(num) ? 'red' : 'black'
  }

  function addBet(type: Bet['type'], value: number | string, payout: number) {
    if (!user || betAmount > user.balance) {
      setError(!user ? 'Please log in to play' : 'Insufficient balance')
      return
    }

    const totalBetAmount = bets.reduce((sum, bet) => sum + bet.amount, 0) + betAmount
    if (totalBetAmount > user.balance) {
      setError('Total bets exceed your balance')
      return
    }

    const newBet: Bet = { type, value, amount: betAmount, payout }
    setBets([...bets, newBet])
    setError(null)
    soundEffects.play('click')
  }

  function removeBet(index: number) {
    setBets(bets.filter((_, i) => i !== index))
    soundEffects.play('click')
  }

  function clearBets() {
    setBets([])
    soundEffects.play('click')
  }

  async function spin() {
    if (bets.length === 0) {
      setError('Please place at least one bet')
      return
    }

    const totalBetAmount = bets.reduce((sum, bet) => sum + bet.amount, 0)
    if (!user || totalBetAmount > user.balance) {
      setError(!user ? 'Please log in to play' : 'Insufficient balance')
      return
    }

    setSpinning(true)
    setResult(null)
    setError(null)
    setWinningNumber(null)

    soundEffects.play('click')

    // Animate the ball spinning
    let position = 0
    const spinInterval = setInterval(() => {
      position = (position + 10) % 360
      setBallPosition(position)
    }, 50)

    try {
      // Simulate spinning duration
      await new Promise(resolve => setTimeout(resolve, 3000))

      const res = await api('/api/games/roulette/spin', {
        method: 'POST',
        body: JSON.stringify({ bets })
      })

      clearInterval(spinInterval)
      setWinningNumber(res.winningNumber)
      setResult(res)

      // Play win/loss sound
      if (res.totalWin > 0) {
        soundEffects.play('win')
      } else {
        soundEffects.play('loss')
      }

      await refresh()
      await loadHistory()

    } catch (e) {
      console.error(e)
      setError('Failed to spin. Please try again.')
      clearInterval(spinInterval)
    }

    setSpinning(false)
  }

  function newGame() {
    setBets([])
    setResult(null)
    setWinningNumber(null)
    setError(null)
  }

  const totalBetAmount = bets.reduce((sum, bet) => sum + bet.amount, 0)
  const quickBetAmounts = [1, 5, 10, 25, 50]

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
          🎡 Royal Roulette
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Place your bets and watch the wheel spin! Will fortune favor you?
        </p>
      </div>

      {/* Main Game Area */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Game Display */}
        <div className="lg:col-span-2 space-y-6">
          {/* Roulette Wheel */}
          <div className="card-modern p-8 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-red-600/10 to-green-600/10"></div>
            <div className="relative z-10">
              <div className="flex justify-center mb-6">
                <div className="relative">
                  {/* Wheel */}
                  <div className={`w-64 h-64 rounded-full border-8 border-yellow-500 bg-gradient-to-br from-red-800 via-black to-green-800 relative ${spinning ? 'animate-spin' : ''}`}>
                    {/* Numbers around the wheel */}
                    {Array.from({ length: 37 }, (_, i) => i).map((num) => {
                      const angle = (num * 360) / 37
                      const color = getNumberColor(num)
                      return (
                        <div
                          key={num}
                          className={`absolute w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold transform -translate-x-1/2 -translate-y-1/2 ${
                            color === 'red' ? 'bg-red-600' : 
                            color === 'black' ? 'bg-gray-900' : 
                            'bg-green-600'
                          } ${winningNumber === num ? 'ring-4 ring-yellow-400 scale-125' : ''}`}
                          style={{
                            left: `${50 + 40 * Math.cos((angle - 90) * Math.PI / 180)}%`,
                            top: `${50 + 40 * Math.sin((angle - 90) * Math.PI / 180)}%`,
                          }}
                        >
                          {num}
                        </div>
                      )
                    })}
                    
                    {/* Ball */}
                    <div
                      className="absolute w-4 h-4 bg-white rounded-full shadow-lg transform -translate-x-1/2 -translate-y-1/2 z-10"
                      style={{
                        left: `${50 + 35 * Math.cos(ballPosition * Math.PI / 180)}%`,
                        top: `${50 + 35 * Math.sin(ballPosition * Math.PI / 180)}%`,
                      }}
                    />
                    
                    {/* Center */}
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-yellow-500 rounded-full flex items-center justify-center">
                      <span className="text-black font-bold text-lg">🎡</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Winning Number Display */}
              {winningNumber !== null && (
                <div className="text-center mb-6 fade-in">
                  <div className="text-3xl font-bold mb-2">
                    🎉 Winning Number: 
                    <span className={`ml-2 px-4 py-2 rounded-lg ${
                      getNumberColor(winningNumber) === 'red' ? 'bg-red-600' :
                      getNumberColor(winningNumber) === 'black' ? 'bg-gray-900' :
                      'bg-green-600'
                    } text-white`}>
                      {winningNumber}
                    </span>
                  </div>
                  {result && (
                    <div className={`text-2xl font-bold ${result.totalWin > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {result.totalWin > 0 ? `+$${result.totalWin}` : `-$${totalBetAmount}`}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Betting Board */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4">Betting Board</h3>
            
            {/* Number Grid */}
            <div className="mb-6">
              <div className="grid grid-cols-3 gap-1 mb-2">
                {/* 0 */}
                <button
                  onClick={() => addBet('number', 0, 35)}
                  disabled={spinning}
                  className="col-span-3 bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
                >
                  0 (35:1)
                </button>
              </div>
              
              <div className="grid grid-cols-12 gap-1">
                {Array.from({ length: 36 }, (_, i) => i + 1).map((num) => {
                  const color = getNumberColor(num)
                  return (
                    <button
                      key={num}
                      onClick={() => addBet('number', num, 35)}
                      disabled={spinning}
                      className={`${
                        color === 'red' ? 'bg-red-600 hover:bg-red-500' : 'bg-gray-800 hover:bg-gray-700'
                      } text-white font-bold py-2 text-sm rounded disabled:opacity-50 transition-colors`}
                    >
                      {num}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Outside Bets */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <button
                onClick={() => addBet('red', 'Red', 1)}
                disabled={spinning}
                className="bg-red-600 hover:bg-red-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                Red (1:1)
              </button>
              <button
                onClick={() => addBet('black', 'Black', 1)}
                disabled={spinning}
                className="bg-gray-800 hover:bg-gray-700 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                Black (1:1)
              </button>
              <button
                onClick={() => addBet('odd', 'Odd', 1)}
                disabled={spinning}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                Odd (1:1)
              </button>
              <button
                onClick={() => addBet('even', 'Even', 1)}
                disabled={spinning}
                className="bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                Even (1:1)
              </button>
              <button
                onClick={() => addBet('low', '1-18', 1)}
                disabled={spinning}
                className="bg-orange-600 hover:bg-orange-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                1-18 (1:1)
              </button>
              <button
                onClick={() => addBet('high', '19-36', 1)}
                disabled={spinning}
                className="bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                19-36 (1:1)
              </button>
            </div>

            {/* Dozen Bets */}
            <div className="grid grid-cols-3 gap-3 mt-3">
              <button
                onClick={() => addBet('dozen1', '1st 12', 2)}
                disabled={spinning}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                1st 12 (2:1)
              </button>
              <button
                onClick={() => addBet('dozen2', '2nd 12', 2)}
                disabled={spinning}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                2nd 12 (2:1)
              </button>
              <button
                onClick={() => addBet('dozen3', '3rd 12', 2)}
                disabled={spinning}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded disabled:opacity-50 transition-colors"
              >
                3rd 12 (2:1)
              </button>
            </div>
          </div>

          {/* Current Bets */}
          {bets.length > 0 && (
            <div className="card-modern p-6">
              <h3 className="text-xl font-bold mb-4 flex items-center justify-between">
                Current Bets
                <button
                  onClick={clearBets}
                  disabled={spinning}
                  className="btn-secondary text-sm py-1 px-3 disabled:opacity-50"
                >
                  Clear All
                </button>
              </h3>
              
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {bets.map((bet, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-800/50 p-3 rounded-lg">
                    <div>
                      <span className="font-bold">{bet.value}</span>
                      <span className="text-gray-400 ml-2">({bet.payout}:1)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-yellow-400 font-bold">${bet.amount}</span>
                      <button
                        onClick={() => removeBet(index)}
                        disabled={spinning}
                        className="text-red-400 hover:text-red-300 disabled:opacity-50"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-4 pt-4 border-t border-gray-700">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total Bet:</span>
                  <span className="text-yellow-400">${totalBetAmount}</span>
                </div>
              </div>
            </div>
          )}

          {/* Game Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-blue-400">{history.length}</div>
              <div className="text-xs text-gray-400">Total Spins</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-green-400">
                {history.filter(h => h.totalWin > 0).length}
              </div>
              <div className="text-xs text-gray-400">Wins</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-purple-400">
                {history.length > 0 ? 
                  `${((history.filter(h => h.totalWin > 0).length / history.length) * 100).toFixed(1)}%` : 
                  '0%'
                }
              </div>
              <div className="text-xs text-gray-400">Win Rate</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-yellow-400">
                {history.length > 0 ? 
                  `$${Math.max(...history.map(h => h.totalWin))}` : 
                  '$0'
                }
              </div>
              <div className="text-xs text-gray-400">Best Win</div>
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
                        item.totalWin > 0 ? 'border-green-400 bg-green-900/20' : 'border-red-400 bg-red-900/20'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-lg">
                            🎡 Spin #{item.id}
                          </div>
                          <div className="text-sm text-gray-400">
                            Winning Number: 
                            <span className={`ml-1 px-2 py-1 rounded ${
                              getNumberColor(item.winningNumber) === 'red' ? 'bg-red-600' :
                              getNumberColor(item.winningNumber) === 'black' ? 'bg-gray-900' :
                              'bg-green-600'
                            } text-white`}>
                              {item.winningNumber}
                            </span>
                          </div>
                          <div className="text-sm text-gray-400">
                            Total Bet: ${item.totalBet} • Bets: {item.bets.length}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(item.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className={`text-lg font-bold ${item.totalWin > 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {item.totalWin > 0 ? `+$${item.totalWin}` : `-$${item.totalBet}`}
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
            />
          )}

          {/* Bet Amount */}
          <div className="card-modern p-6">
            <Tooltip content="Set the amount for each bet you place.">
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
                    onClick={() => setBetAmount(amount)}
                    disabled={spinning}
                    className={`btn-secondary text-sm py-2 ${
                      betAmount === amount ? 'bg-yellow-600 text-white' : ''
                    } disabled:opacity-50`}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
              
              <input 
                type="number" 
                value={betAmount} 
                onChange={e => setBetAmount(Number(e.target.value))}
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
            bets.length === 0 ? "Place at least one bet to spin" :
            !user ? "Please log in to play" :
            totalBetAmount > user.balance ? "Insufficient balance" :
            "Spin the wheel and see where the ball lands!"
          }>
            <button 
              onClick={spin}
              disabled={spinning || !user || bets.length === 0 || totalBetAmount > user.balance}
              className="btn-primary w-full text-xl py-6 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-400 hover:to-pink-400 relative"
            >
              {spinning ? (
                <LoadingState 
                  size="medium" 
                  text="Spinning..." 
                  className="text-white"
                />
              ) : (
                `🎡 SPIN - $${totalBetAmount}`
              )}
            </button>
          </Tooltip>

          {/* New Game Button */}
          {result && (
            <button 
              onClick={newGame}
              className="btn-secondary w-full py-4"
            >
              🎲 NEW GAME
            </button>
          )}

          {/* Game Rules */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Payouts
            </h3>
            
            <div className="space-y-2 text-sm text-gray-300">
              <div className="flex justify-between">
                <span>Single Number:</span>
                <span className="text-yellow-400">35:1</span>
              </div>
              <div className="flex justify-between">
                <span>Red/Black, Odd/Even:</span>
                <span className="text-yellow-400">1:1</span>
              </div>
              <div className="flex justify-between">
                <span>1-18, 19-36:</span>
                <span className="text-yellow-400">1:1</span>
              </div>
              <div className="flex justify-between">
                <span>Dozens (1-12, etc.):</span>
                <span className="text-yellow-400">2:1</span>
              </div>
              <div className="flex justify-between">
                <span>Columns:</span>
                <span className="text-yellow-400">2:1</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
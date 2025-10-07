import { useState, useEffect } from 'react'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'
import { soundEffects } from '../utils/soundEffects'
import Tooltip from '../components/Tooltip'
import LoadingState from '../components/LoadingState'
import ErrorMessage from '../components/ErrorMessage'

interface Card {
  suit: '♠' | '♥' | '♦' | '♣'
  rank: string
  value: number
}

interface PokerResult {
  playerHand: Card[]
  dealerHand: Card[]
  communityCards: Card[]
  playerHandRank: string
  dealerHandRank: string
  winner: 'player' | 'dealer' | 'tie'
  win: number
  balance: number
}

interface PokerHistory {
  id: number
  betAmount: number
  winAmount: number
  playerHandRank: string
  dealerHandRank: string
  winner: string
  createdAt: string
}

export default function Poker() {
  const [bet, setBet] = useState(10)
  const [gameState, setGameState] = useState<'betting' | 'preflop' | 'flop' | 'turn' | 'river' | 'finished'>('betting')
  const [result, setResult] = useState<PokerResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<PokerHistory[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dealingAnimation, setDealingAnimation] = useState(false)
  const [currentPot, setCurrentPot] = useState(0)

  const { user, refresh } = useAuth()

  useEffect(() => {
    if (user) {
      loadHistory()
    }
  }, [user])

  async function loadHistory() {
    try {
      setError(null)
      const res = await api('/api/games/poker/history')
      setHistory(res.history || [])
    } catch (e) {
      console.error('Failed to load history:', e)
      setError('Failed to load game history')
    }
  }

  async function startGame() {
    if (!user || bet > user.balance) {
      setError(!user ? 'Please log in to play' : 'Insufficient balance')
      return
    }

    setLoading(true)
    setDealingAnimation(true)
    setGameState('preflop')
    setResult(null)
    setError(null)
    setCurrentPot(bet * 2) // Player bet + dealer ante
// (line removed – setPlayerAction is not declared in this component)

    soundEffects.play('click')

    try {
      const res = await api('/api/games/poker/start', {
        method: 'POST',
        body: JSON.stringify({ bet })
      })

      // Simulate dealing animation
      setTimeout(() => {
        setResult(res)
        setDealingAnimation(false)
      }, 1500)

      await refresh()
    } catch (e) {
      console.error(e)
      setError('Failed to start game. Please try again.')
      setGameState('betting')
      setDealingAnimation(false)
    }

    setLoading(false)
  }

  async function nextRound() {
    if (!result || gameState === 'finished') return

    setLoading(true)
    soundEffects.play('click')

    try {
      const nextState = gameState === 'preflop' ? 'flop' : 
                       gameState === 'flop' ? 'turn' : 
                       gameState === 'turn' ? 'river' : 'finished'

      const res = await api('/api/games/poker/next', {
        method: 'POST',
        body: JSON.stringify({ round: nextState })
      })

      setResult(res)
      setGameState(nextState)

      if (nextState === 'finished') {
        if (res.win > 0) {
          soundEffects.play('win')
        } else {
          soundEffects.play('loss')
        }
        await refresh()
        await loadHistory()
      }
    } catch (e) {
      console.error(e)
      setError('Failed to proceed. Please try again.')
    }

    setLoading(false)
  }

  async function fold() {
    setLoading(true)
    soundEffects.play('click')

    try {
      const res = await api('/api/games/poker/fold', { method: 'POST' })
      setResult(res)
      setGameState('finished')
      soundEffects.play('loss')
      await refresh()
      await loadHistory()
    } catch (e) {
      console.error(e)
      setError('Failed to fold. Please try again.')
    }

    setLoading(false)
  }

  async function call() {
    setLoading(true)
    soundEffects.play('click')

    try {
      await nextRound()
    } catch (e) {
      console.error(e)
      setError('Failed to call. Please try again.')
    }

    setLoading(false)
  }

  async function raise() {
    if (!user || bet > user.balance) {
      setError('Insufficient balance to raise')
      return
    }

    setLoading(true)
    // setPlayerAction('raise') // removed – not used in this component
    setCurrentPot(currentPot + bet)
    soundEffects.play('click')

    try {
      const res = await api('/api/games/poker/raise', {
        method: 'POST',
        body: JSON.stringify({ raiseAmount: bet })
      })
      
      setResult(res)
      await refresh()
      await nextRound()
    } catch (e) {
      console.error(e)
      setError('Failed to raise. Please try again.')
    }

    setLoading(false)
  }

  function newGame() {
    setGameState('betting')
    setResult(null)
    setError(null)
    setCurrentPot(0)
  }

  function getCardDisplay(card: Card, hidden = false) {
    if (hidden) {
      return (
        <div className="w-16 h-24 md:w-20 md:h-28 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg border-2 border-gray-300 flex items-center justify-center shadow-lg">
          <div className="text-white text-2xl">🂠</div>
        </div>
      )
    }

    const isRed = card.suit === '♥' || card.suit === '♦'
    return (
      <div className={`
        w-16 h-24 md:w-20 md:h-28 bg-white rounded-lg border-2 border-gray-300 
        flex flex-col items-center justify-between p-2 shadow-lg
        ${dealingAnimation ? 'animate-bounce' : 'hover:scale-105 transition-transform'}
      `}>
        <div className={`text-sm font-bold ${isRed ? 'text-red-500' : 'text-black'}`}>
          {card.rank}
        </div>
        <div className={`text-2xl ${isRed ? 'text-red-500' : 'text-black'}`}>
          {card.suit}
        </div>
        <div className={`text-sm font-bold ${isRed ? 'text-red-500' : 'text-black'} rotate-180`}>
          {card.rank}
        </div>
      </div>
    )
  }

  function getGameStateMessage() {
    if (!result) return ''
    
    if (gameState === 'finished') {
      switch (result.winner) {
        case 'player':
          return '🎉 YOU WIN! 🎉'
        case 'dealer':
          return '😔 Dealer Wins'
        case 'tie':
          return '🤝 Tie Game'
        default:
          return ''
      }
    }

    return `${gameState.charAt(0).toUpperCase() + gameState.slice(1)} Round`
  }

  const quickBetAmounts = [5, 10, 25, 50, 100]

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
          🃏 Royal Poker
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Texas Hold'em style poker. Make the best 5-card hand to beat the dealer!
        </p>
      </div>

      {/* Main Game Area */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Game Display */}
        <div className="lg:col-span-2 space-y-6">
          {/* Poker Table */}
          <div className="card-modern p-8 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-green-600/10 to-emerald-600/10"></div>
            <div className="relative z-10">
              
              {/* Pot Display */}
              {currentPot > 0 && (
                <div className="text-center mb-6">
                  <div className="text-xl font-bold text-yellow-400">
                    💰 Pot: ${currentPot}
                  </div>
                </div>
              )}

              {/* Community Cards */}
              {result && gameState !== 'preflop' && (
                <div className="mb-8">
                  <h3 className="text-xl font-bold mb-4 text-center">Community Cards</h3>
                  <div className="flex justify-center gap-2 mb-4">
                    {result.communityCards.map((card, index) => {
                      const shouldShow = 
                        (gameState === 'flop' && index < 3) ||
                        (gameState === 'turn' && index < 4) ||
                        (gameState === 'river' || gameState === 'finished')
                      
                      return (
                        <div key={index} className="slide-up" style={{ animationDelay: `${index * 200}ms` }}>
                          {shouldShow ? getCardDisplay(card) : getCardDisplay(card, true)}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Dealer Section */}
              <div className="mb-8">
                <h3 className="text-xl font-bold mb-4 text-center">
                  🎩 Dealer {result && gameState === 'finished' && `(${result.dealerHandRank})`}
                </h3>
                <div className="flex justify-center gap-2 mb-4 min-h-32">
                  {result?.dealerHand.map((card, index) => (
                    <div key={index} className="slide-up" style={{ animationDelay: `${index * 200}ms` }}>
                      {gameState === 'finished' ? getCardDisplay(card) : getCardDisplay(card, true)}
                    </div>
                  )) || (
                    <div className="text-gray-500 text-center py-8">
                      Waiting for cards...
                    </div>
                  )}
                </div>
              </div>

              {/* Game State Message */}
              <div className="text-center mb-6">
                <div className="text-2xl font-bold mb-2">
                  {getGameStateMessage()}
                </div>
                {gameState === 'finished' && result && (
                  <div className={`text-2xl font-bold ${result.win > 0 ? 'text-green-400' : result.win === 0 ? 'text-yellow-400' : 'text-red-400'}`}>
                    {result.win > 0 ? `+$${result.win}` : result.win === 0 ? 'Push' : `-$${bet}`}
                  </div>
                )}
              </div>

              {/* Player Section */}
              <div>
                <h3 className="text-xl font-bold mb-4 text-center">
                  👤 You {result && gameState === 'finished' && `(${result.playerHandRank})`}
                </h3>
                <div className="flex justify-center gap-2 mb-4 min-h-32">
                  {result?.playerHand.map((card, index) => (
                    <div key={index} className="slide-up" style={{ animationDelay: `${(index + 2) * 200}ms` }}>
                      {getCardDisplay(card)}
                    </div>
                  )) || (
                    <div className="text-gray-500 text-center py-8">
                      Waiting for cards...
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Hand Rankings */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Hand Rankings (Highest to Lowest)
            </h3>
            
            <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-300">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Royal Flush:</span>
                  <span className="text-yellow-400">A♠ K♠ Q♠ J♠ 10♠</span>
                </div>
                <div className="flex justify-between">
                  <span>Straight Flush:</span>
                  <span className="text-yellow-400">5♥ 4♥ 3♥ 2♥ A♥</span>
                </div>
                <div className="flex justify-between">
                  <span>Four of a Kind:</span>
                  <span className="text-yellow-400">K♠ K♥ K♦ K♣</span>
                </div>
                <div className="flex justify-between">
                  <span>Full House:</span>
                  <span className="text-yellow-400">A♠ A♥ A♦ K♠ K♥</span>
                </div>
                <div className="flex justify-between">
                  <span>Flush:</span>
                  <span className="text-yellow-400">A♠ J♠ 9♠ 5♠ 3♠</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Straight:</span>
                  <span className="text-yellow-400">10♠ 9♥ 8♦ 7♣ 6♠</span>
                </div>
                <div className="flex justify-between">
                  <span>Three of a Kind:</span>
                  <span className="text-yellow-400">Q♠ Q♥ Q♦</span>
                </div>
                <div className="flex justify-between">
                  <span>Two Pair:</span>
                  <span className="text-yellow-400">J♠ J♥ 4♦ 4♣</span>
                </div>
                <div className="flex justify-between">
                  <span>One Pair:</span>
                  <span className="text-yellow-400">10♠ 10♥</span>
                </div>
                <div className="flex justify-between">
                  <span>High Card:</span>
                  <span className="text-yellow-400">A♠ K♥ Q♦ J♣ 9♠</span>
                </div>
              </div>
            </div>
          </div>

          {/* Game Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-blue-400">{history.length}</div>
              <div className="text-xs text-gray-400">Total Games</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-green-400">
                {history.filter(h => h.winAmount > 0).length}
              </div>
              <div className="text-xs text-gray-400">Wins</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-purple-400">
                {history.length > 0 ? 
                  `${((history.filter(h => h.winAmount > 0).length / history.length) * 100).toFixed(1)}%` : 
                  '0%'
                }
              </div>
              <div className="text-xs text-gray-400">Win Rate</div>
            </div>
            <div className="card-modern p-4 text-center">
              <div className="text-2xl font-bold text-yellow-400">
                {history.length > 0 ? 
                  `$${Math.max(...history.map(h => h.winAmount))}` : 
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
                Game History
              </h3>
              <div className="max-h-96 overflow-y-auto space-y-3">
                {history.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    No games yet. Start playing to see your history!
                  </div>
                ) : (
                  history.map((item) => (
                    <div 
                      key={item.id} 
                      className={`p-4 rounded-lg border-l-4 ${
                        item.winAmount > 0 ? 'border-green-400 bg-green-900/20' : 
                        item.winAmount === 0 ? 'border-yellow-400 bg-yellow-900/20' :
                        'border-red-400 bg-red-900/20'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-lg">
                            🃏 Game #{item.id}
                          </div>
                          <div className="text-sm text-gray-400">
                            Bet: ${item.betAmount} • Winner: {item.winner}
                          </div>
                          <div className="text-sm font-bold">
                            You: {item.playerHandRank} • Dealer: {item.dealerHandRank}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(item.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className={`text-lg font-bold ${
                          item.winAmount > 0 ? 'text-green-400' : 
                          item.winAmount === 0 ? 'text-yellow-400' : 
                          'text-red-400'
                        }`}>
                          {item.winAmount > 0 ? `+$${item.winAmount}` : 
                           item.winAmount === 0 ? 'Push' : 
                           `-$${item.betAmount}`}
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

          {/* Betting Controls */}
          {gameState === 'betting' && (
            <div className="card-modern p-6">
              <Tooltip content="Set your bet amount for this hand.">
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
                      disabled={loading}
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
                  disabled={loading}
                  placeholder="Custom amount"
                />
                
                <div className="text-sm text-gray-400">
                  Balance: ${user?.balance || 0}
                </div>
              </div>
            </div>
          )}

          {/* Game Actions */}
          <div className="card-modern p-6">
            <h3 className="text-xl font-bold mb-4">Game Actions</h3>
            
            {gameState === 'betting' && (
              <Tooltip content={
                !user ? "Please log in to play" :
                bet > user.balance ? "Insufficient balance" :
                "Start a new hand of poker"
              }>
                <button 
                  onClick={startGame}
                  disabled={loading || !user || bet > user.balance}
                  className="btn-primary w-full text-xl py-4 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-400 hover:to-emerald-400"
                >
                  {loading ? (
                    <LoadingState 
                      size="medium" 
                      text="Dealing..." 
                      className="text-white"
                    />
                  ) : (
                    `🃏 DEAL - $${bet}`
                  )}
                </button>
              </Tooltip>
            )}

            {(gameState === 'preflop' || gameState === 'flop' || gameState === 'turn') && (
              <div className="space-y-3">
                <button 
                  onClick={call}
                  disabled={loading}
                  className="btn-primary w-full py-3 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 disabled:opacity-50"
                >
                  {loading ? 'Calling...' : '✓ CALL'}
                </button>
                
                <button 
                  onClick={raise}
                  disabled={loading || !user || bet > user.balance}
                  className="btn-primary w-full py-3 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-400 hover:to-red-400 disabled:opacity-50"
                >
                  {loading ? 'Raising...' : `📈 RAISE $${bet}`}
                </button>
                
                <button 
                  onClick={fold}
                  disabled={loading}
                  className="btn-secondary w-full py-3 disabled:opacity-50"
                >
                  {loading ? 'Folding...' : '🚫 FOLD'}
                </button>
              </div>
            )}

            {gameState === 'river' && (
              <button 
                onClick={nextRound}
                disabled={loading}
                className="btn-primary w-full py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 disabled:opacity-50"
              >
                {loading ? 'Revealing...' : '🎭 SHOWDOWN'}
              </button>
            )}

            {gameState === 'finished' && (
              <button 
                onClick={newGame}
                className="btn-primary w-full py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400"
              >
                🎲 NEW GAME
              </button>
            )}
          </div>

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
                <span>You and the dealer each get 2 hole cards</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>5 community cards are revealed in stages</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>Make the best 5-card hand from 7 available cards</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>Call to match, raise to increase, or fold to quit</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                <span>Beat the dealer's hand to win the pot</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
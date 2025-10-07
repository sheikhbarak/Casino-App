import { useState, useEffect } from 'react'
import { api } from '../api'

interface GameConfig {
  gameType: string
  settings: {
    rtp_percentage?: number
    house_edge?: number
    min_bet?: number
    max_bet?: number
    max_payout?: number
    [key: string]: any
  }
  gameSpecific: { [key: string]: any }
}

interface GameConfigSummary {
  [gameType: string]: GameConfig
}

export function GameSettings() {
  const [gameConfigs, setGameConfigs] = useState<GameConfigSummary>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeGame, setActiveGame] = useState<string>('SLOTS')
  const [saving, setSaving] = useState(false)
  const [showResetModal, setShowResetModal] = useState<string | null>(null)

  const gameTypes = ['SLOTS', 'DICE', 'CRASH']

  useEffect(() => {
    fetchGameConfigs()
  }, [])

  const fetchGameConfigs = async () => {
    try {
      setLoading(true)
      const response = await api('/api/admin/game-configs/summary')
      setGameConfigs(response.configs)
      setError(null)
    } catch (err) {
      setError('Failed to fetch game configurations')
      console.error('Error fetching game configs:', err)
    } finally {
      setLoading(false)
    }
  }

  const updateGameConfig = async (gameType: string, updates: any) => {
    try {
      setSaving(true)
      await api(`/api/admin/game-config/${gameType}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      await fetchGameConfigs()
    } catch (err) {
      console.error('Error updating game config:', err)
      alert('Failed to update game configuration')
    } finally {
      setSaving(false)
    }
  }

  const resetGameConfig = async (gameType: string) => {
    try {
      setSaving(true)
      await api(`/api/admin/game-config/${gameType}/reset`, {
        method: 'POST'
      })
      await fetchGameConfigs()
      setShowResetModal(null)
    } catch (err) {
      console.error('Error resetting game config:', err)
      alert('Failed to reset game configuration')
    } finally {
      setSaving(false)
    }
  }

  const handleSettingChange = (gameType: string, key: string, value: any) => {
    const currentConfig = gameConfigs[gameType]
    if (!currentConfig) return

    const updates: any = {}
    
    // Determine if this is a general setting or game-specific
    if (['rtp_percentage', 'house_edge', 'min_bet', 'max_bet', 'max_payout'].includes(key)) {
      updates[key] = value
    } else {
      updates[key] = value
    }

    updateGameConfig(gameType, updates)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <div className="mt-2 text-sm text-red-700">
              <p>{error}</p>
            </div>
            <div className="mt-4">
              <button
                onClick={fetchGameConfigs}
                className="bg-red-100 px-3 py-2 rounded-md text-sm font-medium text-red-800 hover:bg-red-200"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const currentConfig = gameConfigs[activeGame]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Game Configuration</h1>
        <p className="text-gray-600">Configure RTP rates, house edge, betting limits, and game-specific settings</p>
      </div>

      {/* Game Type Tabs */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex">
            {gameTypes.map(gameType => (
              <button
                key={gameType}
                onClick={() => setActiveGame(gameType)}
                className={`py-4 px-6 text-sm font-medium border-b-2 ${
                  activeGame === gameType
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {gameType} {gameType === 'SLOTS' ? '🎰' : gameType === 'DICE' ? '🎲' : '💥'}
              </button>
            ))}
          </nav>
        </div>

        {/* Game Configuration Content */}
        <div className="p-6">
          {currentConfig ? (
            <div className="space-y-8">
              {/* General Settings */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">General Settings</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      RTP Percentage (%)
                    </label>
                    <input
                      type="number"
                      min="80"
                      max="99"
                      step="0.1"
                      value={currentConfig.settings.rtp_percentage || 95}
                      onChange={(e) => handleSettingChange(activeGame, 'rtp_percentage', parseFloat(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={saving}
                    />
                    <p className="text-xs text-gray-500 mt-1">Return to Player percentage</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      House Edge (%)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      step="0.1"
                      value={currentConfig.settings.house_edge || 5}
                      onChange={(e) => handleSettingChange(activeGame, 'house_edge', parseFloat(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={saving}
                    />
                    <p className="text-xs text-gray-500 mt-1">Casino advantage percentage</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Minimum Bet
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={currentConfig.settings.min_bet || 1}
                      onChange={(e) => handleSettingChange(activeGame, 'min_bet', parseInt(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={saving}
                    />
                    <p className="text-xs text-gray-500 mt-1">Minimum bet amount</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Maximum Bet
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={currentConfig.settings.max_bet || 1000}
                      onChange={(e) => handleSettingChange(activeGame, 'max_bet', parseInt(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={saving}
                    />
                    <p className="text-xs text-gray-500 mt-1">Maximum bet amount</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Maximum Payout
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={currentConfig.settings.max_payout || 10000}
                      onChange={(e) => handleSettingChange(activeGame, 'max_payout', parseInt(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={saving}
                    />
                    <p className="text-xs text-gray-500 mt-1">Maximum payout limit</p>
                  </div>
                </div>
              </div>

              {/* Game-Specific Settings */}
              <div className="bg-blue-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  {activeGame} Specific Settings
                </h3>
                
                {activeGame === 'SLOTS' && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-md font-medium text-gray-800 mb-3">Symbol Frequencies</h4>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {Object.entries(currentConfig.gameSpecific.symbol_frequencies || {}).map(([symbol, frequency]) => (
                          <div key={symbol} className="flex items-center space-x-2">
                            <span className="text-2xl">{symbol}</span>
                            <input
                              type="number"
                              min="1"
                              max="100"
                              value={frequency as number}
                              onChange={(e) => {
                                const newFreqs = { ...currentConfig.gameSpecific.symbol_frequencies }
                                newFreqs[symbol] = parseInt(e.target.value)
                                handleSettingChange(activeGame, 'symbol_frequencies', newFreqs)
                              }}
                              className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                              disabled={saving}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-md font-medium text-gray-800 mb-3">Symbol Multipliers</h4>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {Object.entries(currentConfig.gameSpecific.symbol_multipliers || {}).map(([symbol, multiplier]) => (
                          <div key={symbol} className="flex items-center space-x-2">
                            <span className="text-2xl">{symbol}</span>
                            <input
                              type="number"
                              min="1"
                              max="100"
                              step="0.1"
                              value={multiplier as number}
                              onChange={(e) => {
                                const newMults = { ...currentConfig.gameSpecific.symbol_multipliers }
                                newMults[symbol] = parseFloat(e.target.value)
                                handleSettingChange(activeGame, 'symbol_multipliers', newMults)
                              }}
                              className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                              disabled={saving}
                            />
                            <span className="text-xs text-gray-500">x</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeGame === 'DICE' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Minimum Target
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="98"
                        value={currentConfig.gameSpecific.min_target || 1}
                        onChange={(e) => handleSettingChange(activeGame, 'min_target', parseInt(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={saving}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Maximum Target
                      </label>
                      <input
                        type="number"
                        min="2"
                        max="99"
                        value={currentConfig.gameSpecific.max_target || 99}
                        onChange={(e) => handleSettingChange(activeGame, 'max_target', parseInt(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={saving}
                      />
                    </div>
                  </div>
                )}

                {activeGame === 'CRASH' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Minimum Cash Out
                      </label>
                      <input
                        type="number"
                        min="1.01"
                        max="2"
                        step="0.01"
                        value={currentConfig.gameSpecific.min_cash_out || 1.01}
                        onChange={(e) => handleSettingChange(activeGame, 'min_cash_out', parseFloat(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={saving}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Maximum Cash Out
                      </label>
                      <input
                        type="number"
                        min="10"
                        max="1000"
                        value={currentConfig.gameSpecific.max_cash_out || 100}
                        onChange={(e) => handleSettingChange(activeGame, 'max_cash_out', parseInt(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={saving}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Crash Curve Base
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        step="0.1"
                        value={currentConfig.gameSpecific.crash_curve_base || 10}
                        onChange={(e) => handleSettingChange(activeGame, 'crash_curve_base', parseFloat(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={saving}
                      />
                      <p className="text-xs text-gray-500 mt-1">Higher values = higher crash points</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Crash Curve Offset
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="5"
                        step="0.1"
                        value={currentConfig.gameSpecific.crash_curve_offset || 1}
                        onChange={(e) => handleSettingChange(activeGame, 'crash_curve_offset', parseFloat(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={saving}
                      />
                      <p className="text-xs text-gray-500 mt-1">Minimum crash point offset</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Reset Button */}
              <div className="flex justify-end">
                <button
                  onClick={() => setShowResetModal(activeGame)}
                  className="px-4 py-2 text-sm font-medium text-red-600 bg-red-100 rounded-md hover:bg-red-200"
                  disabled={saving}
                >
                  Reset {activeGame} to Defaults
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="text-gray-400 text-6xl mb-4">⚙️</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Configuration Found</h3>
              <p className="text-gray-500">Configuration for {activeGame} not found.</p>
            </div>
          )}
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Reset {showResetModal} Configuration
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Are you sure you want to reset all {showResetModal} settings to their default values? This action cannot be undone.
              </p>
              
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowResetModal(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  onClick={() => resetGameConfig(showResetModal)}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
                  disabled={saving}
                >
                  {saving ? 'Resetting...' : 'Reset Configuration'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {saving && (
        <div className="fixed bottom-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-md shadow-lg">
          Saving changes...
        </div>
      )}
    </div>
  )
}
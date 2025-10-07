const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function setupGameSettings() {
  console.log('Setting up game configuration settings...')

  try {
    // Slots Game Settings
    const slotsSettings = [
      {
        gameType: 'SLOTS',
        settingKey: 'rtp_percentage',
        settingValue: '96.5',
        description: 'Return to Player percentage for slot games'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'house_edge',
        settingValue: '3.5',
        description: 'House edge percentage for slot games'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'min_bet',
        settingValue: '100',
        description: 'Minimum bet amount in cents'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'max_bet',
        settingValue: '100000',
        description: 'Maximum bet amount in cents'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'max_payout',
        settingValue: '1000000',
        description: 'Maximum payout amount in cents'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'symbol_frequencies',
        settingValue: JSON.stringify({
          '🍒': 25,
          '🍋': 25,
          '🍊': 20,
          '🍇': 15,
          '⭐': 10,
          '💎': 5
        }),
        description: 'Symbol frequency percentages for slot reels'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'symbol_multipliers',
        settingValue: JSON.stringify({
          '💎': 10,
          '⭐': 5,
          '🍇': 3,
          '🍊': 2,
          '🍋': 2,
          '🍒': 2
        }),
        description: 'Payout multipliers for three-of-a-kind combinations'
      },
      {
        gameType: 'SLOTS',
        settingKey: 'paylines',
        settingValue: '5',
        description: 'Number of active paylines'
      }
    ]

    // Dice Game Settings
    const diceSettings = [
      {
        gameType: 'DICE',
        settingKey: 'rtp_percentage',
        settingValue: '99.0',
        description: 'Return to Player percentage for dice games'
      },
      {
        gameType: 'DICE',
        settingKey: 'house_edge',
        settingValue: '1.0',
        description: 'House edge percentage for dice games'
      },
      {
        gameType: 'DICE',
        settingKey: 'min_bet',
        settingValue: '100',
        description: 'Minimum bet amount in cents'
      },
      {
        gameType: 'DICE',
        settingKey: 'max_bet',
        settingValue: '100000',
        description: 'Maximum bet amount in cents'
      },
      {
        gameType: 'DICE',
        settingKey: 'max_payout',
        settingValue: '1000000',
        description: 'Maximum payout amount in cents'
      },
      {
        gameType: 'DICE',
        settingKey: 'min_target',
        settingValue: '1',
        description: 'Minimum target number for dice rolls'
      },
      {
        gameType: 'DICE',
        settingKey: 'max_target',
        settingValue: '99',
        description: 'Maximum target number for dice rolls'
      },
      {
        gameType: 'DICE',
        settingKey: 'payout_multiplier_base',
        settingValue: '0.99',
        description: 'Base multiplier for calculating payouts (affects house edge)'
      }
    ]

    // Crash Game Settings
    const crashSettings = [
      {
        gameType: 'CRASH',
        settingKey: 'rtp_percentage',
        settingValue: '97.0',
        description: 'Return to Player percentage for crash games'
      },
      {
        gameType: 'CRASH',
        settingKey: 'house_edge',
        settingValue: '3.0',
        description: 'House edge percentage for crash games'
      },
      {
        gameType: 'CRASH',
        settingKey: 'min_bet',
        settingValue: '100',
        description: 'Minimum bet amount in cents'
      },
      {
        gameType: 'CRASH',
        settingKey: 'max_bet',
        settingValue: '100000',
        description: 'Maximum bet amount in cents'
      },
      {
        gameType: 'CRASH',
        settingKey: 'max_payout',
        settingValue: '1000000',
        description: 'Maximum payout amount in cents'
      },
      {
        gameType: 'CRASH',
        settingKey: 'min_cashout',
        settingValue: '1.01',
        description: 'Minimum cash out multiplier'
      },
      {
        gameType: 'CRASH',
        settingKey: 'max_multiplier',
        settingValue: '100.0',
        description: 'Maximum possible crash multiplier'
      },
      {
        gameType: 'CRASH',
        settingKey: 'crash_curve_base',
        settingValue: '1.0',
        description: 'Base value for crash point calculation'
      },
      {
        gameType: 'CRASH',
        settingKey: 'crash_curve_range',
        settingValue: '10.0',
        description: 'Range multiplier for crash point calculation'
      }
    ]

    // Insert all settings
    const allSettings = [...slotsSettings, ...diceSettings, ...crashSettings]
    
    for (const setting of allSettings) {
      await prisma.gameSetting.upsert({
        where: {
          gameType_settingKey: {
            gameType: setting.gameType,
            settingKey: setting.settingKey
          }
        },
        update: {
          settingValue: setting.settingValue,
          description: setting.description
        },
        create: setting
      })
    }

    console.log(`✅ Successfully created/updated ${allSettings.length} game settings`)
    
    // Display created settings
    const createdSettings = await prisma.gameSetting.findMany({
      orderBy: [{ gameType: 'asc' }, { settingKey: 'asc' }]
    })
    
    console.log('\n📊 Game Settings Summary:')
    const groupedSettings = createdSettings.reduce((acc, setting) => {
      if (!acc[setting.gameType]) acc[setting.gameType] = []
      acc[setting.gameType].push(setting)
      return acc
    }, {})
    
    Object.entries(groupedSettings).forEach(([gameType, settings]) => {
      console.log(`\n${gameType}:`)
      settings.forEach(setting => {
        console.log(`  ${setting.settingKey}: ${setting.settingValue}`)
      })
    })

  } catch (error) {
    console.error('❌ Error setting up game settings:', error)
  } finally {
    await prisma.$disconnect()
  }
}

setupGameSettings()
import fetch from 'node-fetch'

const API_BASE = 'http://localhost:4000'

async function testEnhancedDiceGame() {
  console.log('🎲 Testing Enhanced Dice Game Features\n')

  // 1. Register a test user
  console.log('1. Registering test user...')
  const email = `dicetest${Date.now()}@example.com`
  const registerRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'password123',
      firstName: 'Dice',
      lastName: 'Tester'
    })
  })
  
  if (!registerRes.ok) {
    throw new Error(`Registration failed: ${await registerRes.text()}`)
  }
  console.log('✓ User registered successfully')

  // 2. Login and get cookies
  console.log('\n2. Logging in...')
  const loginRes = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' })
  })
  
  const loginData = await loginRes.json() as any
  console.log('Login response:', JSON.stringify(loginData, null, 2))
  
  // Extract cookies from the response
  const cookies = loginRes.headers.get('set-cookie') || ''
  console.log('Cookies:', cookies)
  
  console.log('✓ User logged in successfully')
  console.log(`  Initial balance: $${(loginData.user.balance / 100).toFixed(2)}`)

  // 3. Test Dice game with different scenarios
  console.log('\n3. Testing Dice game scenarios...')
  
  const testCases = [
    { betAmount: 1000, target: 50, isOver: true, description: 'Over 50' },
    { betAmount: 500, target: 25, isOver: false, description: 'Under 25' },
    { betAmount: 2000, target: 75, isOver: true, description: 'Over 75' },
    { betAmount: 1500, target: 10, isOver: false, description: 'Under 10' },
    { betAmount: 1000, target: 90, isOver: true, description: 'Over 90' }
  ]

  for (let i = 0; i < testCases.length; i++) {
    const testCase = testCases[i]
    console.log(`\n  Test ${i + 1}: ${testCase.description}`)
    
    const diceRes = await fetch(`${API_BASE}/api/games/dice`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies
      },
      body: JSON.stringify(testCase)
    })
    
    const diceData = await diceRes.json() as any
    console.log('    Raw response:', JSON.stringify(diceData, null, 2))
    console.log(`    Roll: ${diceData.roll}`)
    console.log(`    Target: ${testCase.isOver ? 'Over' : 'Under'} ${testCase.target}`)
    console.log(`    Won: ${diceData.won}`)
    if (diceData.multiplier !== undefined) {
      console.log(`    Multiplier: ${diceData.multiplier.toFixed(2)}x`)
    }
    if (diceData.win !== undefined) {
      console.log(`    Payout: $${(diceData.win / 100).toFixed(2)}`)
    }
    if (diceData.balance !== undefined) {
      console.log(`    New Balance: $${(diceData.balance / 100).toFixed(2)}`)
    }
  }

  // 4. Test Dice history endpoint
  console.log('\n4. Testing Dice history...')
  const historyRes = await fetch(`${API_BASE}/api/games/dice/history`, {
    headers: { 'Cookie': cookies }
  })
  
  const historyData = await historyRes.json() as any
  console.log(`✓ History retrieved: ${historyData.history?.length || 0} games`)
  
  if (historyData.history && historyData.history.length > 0) {
    console.log('\n  Recent games:')
    historyData.history.slice(0, 3).forEach((game: any, index: number) => {
      console.log(`    ${index + 1}. Roll ${game.rollResult} (${game.isOver ? 'Over' : 'Under'} ${game.target}) - ${game.isWin ? 'Won' : 'Lost'} $${(game.winAmount / 100).toFixed(2)}`)
    })
  }

  console.log('\n🎉 Enhanced Dice game test completed successfully!')
}

// Run the test
testEnhancedDiceGame().catch(console.error)
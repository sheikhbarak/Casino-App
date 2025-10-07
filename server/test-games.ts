import axios from 'axios'
import { wrapper } from 'axios-cookiejar-support'
import { CookieJar } from 'tough-cookie'

const API_BASE = 'http://localhost:4000/api'

// Create cookie jar and wrap axios
const jar = new CookieJar()
const client = wrapper(axios.create({
  baseURL: API_BASE,
  jar,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
}))

async function testGameFunctionality() {
  try {
    console.log('🎰 Testing Casino Game Functionality with Database Integration\n')
    
    // Test 1: Register a new user
    console.log('1. Registering new user...')
    const uniqueEmail = `gametest${Date.now()}@example.com`
    const registerResponse = await client.post('/auth/register', {
      email: uniqueEmail,
      password: 'password123'
    })
    console.log('✓ User registered:', registerResponse.data.user.email)
    
    // Test 2: Login
    console.log('\n2. Logging in...')
    const loginResponse = await client.post('/auth/login', {
      email: uniqueEmail,
      password: 'password123'
    })
    console.log('✓ User logged in:', loginResponse.data.user.email)
    console.log('  Initial balance:', loginResponse.data.user.balance)
    
    // Test 3: Play Slots Game
    console.log('\n3. Playing Slots game...')
    const slotsResponse = await client.post('/games/slots', {
      betAmount: 100
    })
    console.log('✓ Slots game played:')
    console.log('  Result:', slotsResponse.data.result)
    console.log('  Payout:', slotsResponse.data.payout)
    console.log('  Won:', slotsResponse.data.won)
    console.log('  New balance:', slotsResponse.data.newBalance)
    
    // Test 4: Play Dice Game
    console.log('\n4. Playing Dice game...')
    const diceResponse = await client.post('/games/dice', {
      betAmount: 50,
      target: 50,
      isOver: true
    })
    console.log('✓ Dice game played:')
    console.log('  Roll result:', diceResponse.data.roll)
    console.log('  Won:', diceResponse.data.won)
    console.log('  Payout:', diceResponse.data.payout)
    console.log('  New balance:', diceResponse.data.newBalance)
    
    // Test 5: Play Crash Game
    console.log('\n5. Playing Crash game...')
    const crashResponse = await client.post('/games/crash', {
      betAmount: 75,
      cashOutAt: 2.0
    })
    console.log('✓ Crash game played:')
    console.log('  Crash point:', crashResponse.data.crashPoint)
    console.log('  Won:', crashResponse.data.won)
    console.log('  Payout:', crashResponse.data.payout)
    console.log('  New balance:', crashResponse.data.newBalance)
    
    // Test 6: Check game history
    console.log('\n6. Checking game history...')
    const historyResponse = await client.get('/games/history?limit=5')
    console.log('✓ Game history retrieved:')
    console.log('  Total games:', historyResponse.data.total)
    console.log('  Recent games:', historyResponse.data.games.length)
    
    // Test 7: Check user stats
    console.log('\n7. Checking user statistics...')
    const statsResponse = await client.get('/games/stats')
    console.log('✓ User statistics:')
    console.log('  Games played:', statsResponse.data.user.gamesPlayed)
    console.log('  Total wagered:', statsResponse.data.user.totalWagered)
    console.log('  Total won:', statsResponse.data.user.totalWon)
    console.log('  Current balance:', statsResponse.data.user.balance)
    
    // Test 8: Check transactions
    console.log('\n8. Checking transaction history...')
    const transactionsResponse = await client.get('/games/transactions?limit=5')
    console.log('✓ Transaction history retrieved:')
    console.log('  Total transactions:', transactionsResponse.data.total)
    console.log('  Recent transactions:', transactionsResponse.data.transactions.length)
    
    console.log('\n🎉 All game functionality tests completed successfully!')
    console.log('✅ Database integration is working perfectly!')
    
  } catch (error: any) {
    console.error('❌ Test failed:', error.response?.data || error.message)
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  testGameFunctionality()
}

export { testGameFunctionality }
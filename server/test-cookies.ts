import axios from 'axios'
import { wrapper } from 'axios-cookiejar-support'
import { CookieJar } from 'tough-cookie'

const API_BASE = 'http://localhost:4000/api'

async function testCookieAuth() {
  console.log('🍪 Testing Cookie Authentication\n')
  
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
  
  try {
    // Generate unique email for this test run
    const timestamp = Date.now()
    const testEmail = `cookietest${timestamp}@example.com`
    const testPassword = 'testpass123'
    
    // 1. Register a new user
    console.log('1. Registering new user...')
    const registerResponse = await client.post('/auth/register', {
      email: testEmail,
      password: testPassword
    })
    console.log('✓ User registered')
    console.log('Response headers:', registerResponse.headers)
    console.log('Set-Cookie:', registerResponse.headers['set-cookie'])
    
    // 2. Login
    console.log('\n2. Logging in...')
    const loginResponse = await client.post('/auth/login', {
      email: testEmail,
      password: testPassword
    })
    console.log('✓ User logged in')
    console.log('Response headers:', loginResponse.headers)
    console.log('Set-Cookie:', loginResponse.headers['set-cookie'])
    
    // 3. Test authenticated endpoint
    console.log('\n3. Testing authenticated endpoint...')
    const statsResponse = await client.get('/games/stats')
    console.log('✓ Authenticated request successful')
    console.log('Stats:', statsResponse.data)
    
  } catch (error: any) {
    console.log('❌ Test failed:', error.response?.data || error.message)
    if (error.response) {
      console.log('Status:', error.response.status)
      console.log('Headers:', error.response.headers)
    }
  }
}

testCookieAuth()
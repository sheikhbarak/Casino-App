import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function testDatabaseOperations() {
  try {
    console.log('Testing basic database operations...')
    
    // Test 1: Create a test user
    console.log('\n1. Creating test user...')
    const uniqueEmail = `test-${Date.now()}@example.com`
    const testUser = await prisma.user.create({
      data: {
        email: uniqueEmail,
        password: 'hashedpassword',
        balance: 10000
      }
    })
    console.log('✓ Test user created:', testUser.id)
    
    // Test 2: Update user balance
    console.log('\n2. Updating user balance...')
    const updatedUser = await prisma.user.update({
      where: { id: testUser.id },
      data: {
        balance: 9900
      }
    })
    console.log('✓ User balance updated:', updatedUser.balance)
    
    // Test 3: Find user
    console.log('\n3. Finding user...')
    const foundUser = await prisma.user.findUnique({
      where: { id: testUser.id }
    })
    console.log('✓ User found:', foundUser?.email)
    
    // Test 4: List all users
    console.log('\n4. Listing all users...')
    const allUsers = await prisma.user.findMany()
    console.log('✓ Total users in database:', allUsers.length)
    
    // Cleanup: Delete test user
    console.log('\n5. Cleaning up test data...')
    await prisma.user.delete({ where: { id: testUser.id } })
    console.log('✓ Test user deleted')
    
    console.log('\n🎉 Basic database operations completed successfully!')
    
  } catch (error) {
    console.error('❌ Database test failed:', error)
  } finally {
    await prisma.$disconnect()
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  testDatabaseOperations()
}

export { testDatabaseOperations }
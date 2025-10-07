const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function createAdminUser() {
  try {
    const hashedPassword = await bcrypt.hash('admin123', 10)
    
    const admin = await prisma.user.upsert({
      where: { email: 'admin@casino.com' },
      update: {
        role: 'ADMIN',
        password: hashedPassword
      },
      create: {
        email: 'admin@casino.com',
        password: hashedPassword,
        username: 'admin',
        firstName: 'Admin',
        lastName: 'User',
        role: 'ADMIN',
        balance: 100000,
        isActive: true,
        isVerified: true
      }
    })
    
    console.log('Admin user created/updated:', admin.email)
    console.log('Email: admin@casino.com')
    console.log('Password: admin123')
    console.log('Role:', admin.role)
  } catch (error) {
    console.error('Error creating admin user:', error)
  } finally {
    await prisma.$disconnect()
  }
}

createAdminUser()
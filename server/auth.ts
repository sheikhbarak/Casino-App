import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt, { SignOptions } from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { rateLimitLogin, recordFailedLogin, clearLoginAttempts, sanitizeString } from './admin-middleware'
import rateLimit from 'express-rate-limit'

const router = Router()
const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h'

// Rate limiting for registration endpoint
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 registration attempts per windowMs
  message: { error: 'Too many registration attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
})

// Enhanced validation schemas
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/

function validateEmail(email: string): boolean {
  return typeof email === 'string' && 
         email.length >= 5 && 
         email.length <= 254 && 
         emailRegex.test(email)
}

function validatePassword(password: string): boolean {
  return typeof password === 'string' && 
         password.length >= 8 && 
         password.length <= 128 &&
         passwordRegex.test(password)
}

router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { email, password } = req.body
    
    // Enhanced validation
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }
    
    // Sanitize inputs
    const sanitizedEmail = sanitizeString(email.toLowerCase().trim())
    const sanitizedPassword = sanitizeString(password)
    
    // Validate email format
    if (!validateEmail(sanitizedEmail)) {
      return res.status(400).json({ error: 'Invalid email format' })
    }
    
    // Validate password strength
    if (!validatePassword(sanitizedPassword)) {
      return res.status(400).json({ 
        error: 'Password must be at least 8 characters long and contain uppercase, lowercase, number, and special character' 
      })
    }
    
    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email: sanitizedEmail } })
    if (existing) {
      return res.status(400).json({ error: 'User already exists' })
    }
    
    // Hash password with higher cost factor for better security
    const hashedPassword = await bcrypt.hash(sanitizedPassword, 12)
    
    // Create user with additional security fields
    const user = await prisma.user.create({
      data: { 
        email: sanitizedEmail, 
        password: hashedPassword, 
        balance: 1000,
        isActive: true,
        lastLogin: new Date()
      },
      select: { id: true, email: true, balance: true, role: true, isActive: true }
    })
    
    // Create JWT with expiration
    const token = jwt.sign(
      { userId: user.id, email: user.email }, 
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN } as SignOptions
    )
    
    // Enhanced cookie security
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      path: '/'
    }
    
    res.cookie('token', token, cookieOptions)
    res.json({ 
      user: { 
        id: user.id, 
        email: user.email, 
        balance: user.balance, 
        role: user.role 
      },
      message: 'Registration successful'
    })
  } catch (error) {
    console.error('Registration error:', error)
    res.status(500).json({ error: 'Registration failed' })
  }
})

router.post('/login', rateLimitLogin, async (req, res) => {
  const clientIP = req.ip || req.connection.remoteAddress || 'unknown'
  
  try {
    const { email, password } = req.body
    
    // Enhanced validation
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }
    
    // Sanitize inputs
    const sanitizedEmail = sanitizeString(email.toLowerCase().trim())
    const sanitizedPassword = sanitizeString(password)
    
    // Validate email format
    if (!validateEmail(sanitizedEmail)) {
      recordFailedLogin(clientIP)
      return res.status(400).json({ error: 'Invalid email format' })
    }
    
    const user = await prisma.user.findUnique({ where: { email: sanitizedEmail } })
    if (!user) {
      recordFailedLogin(clientIP)
      return res.status(400).json({ error: 'Invalid credentials' })
    }
    
    if (!user.isActive) {
      recordFailedLogin(clientIP)
      return res.status(403).json({ error: 'Account is deactivated' })
    }
    
    const valid = await bcrypt.compare(sanitizedPassword, user.password)
    if (!valid) {
      recordFailedLogin(clientIP)
      return res.status(400).json({ error: 'Invalid credentials' })
    }
    
    // Clear failed login attempts on successful login
    clearLoginAttempts(clientIP)
    
    // Update last login time
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() }
    })
    
    // Create JWT with expiration
    const token = jwt.sign(
      { userId: user.id, email: user.email }, 
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN } as SignOptions
    )
    
    // Enhanced cookie security
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      path: '/'
    }
    
    res.cookie('token', token, cookieOptions)
    res.json({ 
      user: { 
        id: user.id, 
        email: user.email, 
        balance: user.balance, 
        role: user.role 
      },
      message: 'Login successful'
    })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Login failed' })
  }
})

router.post('/logout', (req, res) => {
  res.clearCookie('token')
  res.json({ success: true })
})

router.get('/me', async (req, res) => {
  try {
    const token = req.cookies.token
    if (!token) return res.status(401).json({ error: 'Not authenticated' })
    
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number }
    const user = await prisma.user.findUnique({ 
      where: { id: decoded.userId },
      select: { id: true, email: true, balance: true, role: true }
    })
    if (!user) return res.status(401).json({ error: 'User not found' })
    
    res.json({ user: { id: user.id, email: user.email, balance: user.balance, role: user.role } })
  } catch {
    res.status(401).json({ error: 'Invalid token' })
  }
})

export default router
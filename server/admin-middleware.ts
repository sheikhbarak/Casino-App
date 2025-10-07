import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { PrismaClient, UserRole } from '@prisma/client'
import crypto from 'crypto'

const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h'
const ADMIN_SESSION_TIMEOUT = process.env.ADMIN_SESSION_TIMEOUT || '2h'

// Rate limiting store (in production, use Redis)
const loginAttempts = new Map<string, { count: number; lastAttempt: Date; lockedUntil?: Date }>()
const MAX_LOGIN_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS || '5')
const LOCKOUT_DURATION = 15 * 60 * 1000 // 15 minutes in milliseconds

// Session tracking for admin users
const activeSessions = new Map<number, { sessionId: string; lastActivity: Date; ipAddress: string }>()

// CSRF token store
const csrfTokens = new Map<number, { token: string; expires: Date }>()

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number
        email: string
        role: UserRole
        balance: number
        ip?: string
      }
    }
  }
}

// Middleware to authenticate and attach user to request
export const authenticateUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies.token
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number; iat: number; exp: number }
    
    // Check if token is expired for admin users with shorter timeout
    const user = await prisma.user.findUnique({ 
      where: { id: decoded.userId },
      select: { id: true, email: true, role: true, balance: true, isActive: true, lastLogin: true }
    })

    if (!user) {
      return res.status(401).json({ error: 'User not found' })
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated' })
    }

    // Enhanced session timeout for admin users
    if (user.role !== 'USER') {
      const tokenAge = Date.now() - (decoded.iat * 1000)
      const adminTimeoutMs = parseTimeout(ADMIN_SESSION_TIMEOUT)
      
      if (tokenAge > adminTimeoutMs) {
        return res.status(401).json({ error: 'Admin session expired' })
      }

      // Track admin sessions
      const clientIP = req.ip || req.connection.remoteAddress || 'unknown'
      const existingSession = activeSessions.get(user.id)
      
      if (existingSession && existingSession.ipAddress !== clientIP) {
        // Potential session hijacking - invalidate session
        activeSessions.delete(user.id)
        return res.status(401).json({ error: 'Session security violation detected' })
      }

      // Update session activity
      activeSessions.set(user.id, {
        sessionId: crypto.randomUUID(),
        lastActivity: new Date(),
        ipAddress: clientIP
      })
    }

    // Log IP address for admin actions
    const clientIP = req.ip || req.connection.remoteAddress || 'unknown'
    
    req.user = { ...user, ip: clientIP }
    next()
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ error: 'Token expired' })
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Invalid token' })
    }
    return res.status(401).json({ error: 'Authentication failed' })
  }
}

// Helper function to parse timeout strings
const parseTimeout = (timeout: string): number => {
  const match = timeout.match(/^(\d+)([hm])$/)
  if (!match) return 2 * 60 * 60 * 1000 // default 2 hours
  
  const value = parseInt(match[1])
  const unit = match[2]
  
  return unit === 'h' ? value * 60 * 60 * 1000 : value * 60 * 1000
}

// Rate limiting middleware for login attempts
export const rateLimitLogin = (req: Request, res: Response, next: NextFunction) => {
  const clientIP = req.ip || req.connection.remoteAddress || 'unknown'
  const now = new Date()
  
  const attempts = loginAttempts.get(clientIP)
  
  if (attempts) {
    // Check if account is locked
    if (attempts.lockedUntil && now < attempts.lockedUntil) {
      const remainingTime = Math.ceil((attempts.lockedUntil.getTime() - now.getTime()) / 1000 / 60)
      return res.status(429).json({ 
        error: `Account locked. Try again in ${remainingTime} minutes.`,
        lockedUntil: attempts.lockedUntil
      })
    }
    
    // Reset if lockout period has passed
    if (attempts.lockedUntil && now >= attempts.lockedUntil) {
      loginAttempts.delete(clientIP)
    }
  }
  
  next()
}

// Function to record failed login attempt
export const recordFailedLogin = (clientIP: string) => {
  const now = new Date()
  const attempts = loginAttempts.get(clientIP) || { count: 0, lastAttempt: now }
  
  attempts.count += 1
  attempts.lastAttempt = now
  
  if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
    attempts.lockedUntil = new Date(now.getTime() + LOCKOUT_DURATION)
  }
  
  loginAttempts.set(clientIP, attempts)
}

// Function to clear login attempts on successful login
export const clearLoginAttempts = (clientIP: string) => {
  loginAttempts.delete(clientIP)
}

// Middleware to check if user has admin privileges
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  if (req.user.role !== UserRole.ADMIN && req.user.role !== UserRole.SUPER_ADMIN) {
    return res.status(403).json({ error: 'Admin access required' })
  }

  next()
}

// Middleware to check if user has moderator or higher privileges
export const requireModerator = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const allowedRoles: UserRole[] = [UserRole.MODERATOR, UserRole.ADMIN, UserRole.SUPER_ADMIN]
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Moderator access required' })
  }

  next()
}

// Middleware to check if user has super admin privileges
export const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  if (req.user.role !== UserRole.SUPER_ADMIN) {
    return res.status(403).json({ error: 'Super admin access required' })
  }

  next()
}

// Utility function to log admin actions
export const logAdminAction = async (
  adminId: number,
  action: string,
  targetType?: string,
  targetId?: string,
  details?: any,
  ipAddress?: string
) => {
  try {
    await prisma.adminAction.create({
      data: {
        adminId,
        action,
        targetType,
        targetId,
        details: details ? JSON.stringify(details) : null,
        ipAddress
      }
    })
  } catch (error) {
    console.error('Failed to log admin action:', error)
  }
}

// CSRF protection middleware
export const generateCSRFToken = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const token = crypto.randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

  csrfTokens.set(req.user.id, { token, expires })
  res.setHeader('X-CSRF-Token', token)
  next()
}

export const validateCSRFToken = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  // Skip CSRF validation for GET requests
  if (req.method === 'GET') {
    return next()
  }

  const clientToken = req.headers['x-csrf-token'] as string
  const storedTokenData = csrfTokens.get(req.user.id)

  if (!storedTokenData || !clientToken) {
    return res.status(403).json({ error: 'CSRF token required' })
  }

  if (storedTokenData.expires < new Date()) {
    csrfTokens.delete(req.user.id)
    return res.status(403).json({ error: 'CSRF token expired' })
  }

  if (storedTokenData.token !== clientToken) {
    return res.status(403).json({ error: 'Invalid CSRF token' })
  }

  next()
}

// Input validation middleware
export const validateInput = (schema: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error } = schema.validate(req.body)
    if (error) {
      return res.status(400).json({ error: error.details[0].message })
    }
    next()
  }
}

// Utility function to sanitize strings
export const sanitizeString = (str: string): string => {
  if (typeof str !== 'string') return str
  return str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/javascript:/gi, '')
            .replace(/on\w+\s*=/gi, '')
            .replace(/[<>]/g, '')
            .trim()
}

// Sanitize input to prevent XSS
export const sanitizeInput = (req: Request, res: Response, next: NextFunction) => {

  const sanitizeObject = (obj: any): any => {
    if (typeof obj === 'string') {
      return sanitizeString(obj)
    }
    if (typeof obj === 'object' && obj !== null) {
      const sanitized: any = {}
      for (const key in obj) {
        sanitized[key] = sanitizeObject(obj[key])
      }
      return sanitized
    }
    return obj
  }

  if (req.body) {
    req.body = sanitizeObject(req.body)
  }
  
  next()
}

// Middleware to automatically log admin actions
export const logAction = (action: string, targetType?: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalSend = res.send
    
    res.send = function(data) {
      // Log the action after successful response
      if (req.user && res.statusCode < 400) {
        const targetId = req.params.id || req.body.id || req.query.id
        const ipAddress = req.ip || req.connection.remoteAddress
        
        logAdminAction(
          req.user.id,
          action,
          targetType,
          targetId?.toString(),
          { method: req.method, url: req.originalUrl, body: req.body },
          ipAddress
        )
      }
      
      return originalSend.call(this, data)
    }
    
    next()
  }
}
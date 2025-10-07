import { Server as SocketIOServer } from 'socket.io'
import { Server as HTTPServer } from 'http'
import jwt from 'jsonwebtoken'
import { PrismaClient, UserRole } from '@prisma/client'

const prisma = new PrismaClient()
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'

// Rate limiting for messages
const messageRateLimit = new Map<number, { count: number; resetTime: number }>()
const MAX_MESSAGES_PER_MINUTE = 10
const RATE_LIMIT_WINDOW = 60 * 1000 // 1 minute

// Profanity filter (basic implementation)
const PROFANITY_WORDS = ['spam', 'scam', 'hack', 'cheat', 'bot'] // Add more as needed

// Connection tracking
const connectionAttempts = new Map<string, { count: number; lastAttempt: number }>()
const MAX_CONNECTION_ATTEMPTS = 5
const CONNECTION_COOLDOWN = 5 * 60 * 1000 // 5 minutes

interface ChatUser {
  id: number
  email: string
  role: UserRole
  socketId: string
  currentRoom: string
  isMuted: boolean
  mutedUntil?: Date
}

interface ChatMessage {
  id?: number
  userId: number
  username: string
  message: string
  timestamp: Date
  room: string
  isDeleted: boolean
  deletedBy?: number
}

interface ChatRoom {
  id: string
  name: string
  type: 'global' | 'game'
  users: Map<number, ChatUser>
  messages: ChatMessage[]
  maxMessages: number
}

export class ChatServer {
  private io: SocketIOServer
  private rooms: Map<string, ChatRoom>
  private connectedUsers: Map<string, ChatUser>
  private messageHistory: Map<string, ChatMessage[]>
  private cleanupInterval!: NodeJS.Timeout

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
      },
      // Performance optimizations
      pingTimeout: 60000,
      pingInterval: 25000,
      maxHttpBufferSize: 1e6, // 1MB
      transports: ['websocket', 'polling'],
      allowEIO3: true
    })

    this.rooms = new Map()
    this.connectedUsers = new Map()
    this.messageHistory = new Map()

    // Initialize default rooms
    this.initializeRooms()
    this.setupSocketHandlers()
    this.startCleanupTasks()
  }

  private startCleanupTasks() {
    // Clean up expired rate limits and old messages every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredData()
    }, 5 * 60 * 1000)
  }

  private cleanupExpiredData() {
    const now = Date.now()
    
    // Clean up expired rate limits
    for (const [userId, rateLimit] of messageRateLimit.entries()) {
      if (now > rateLimit.resetTime) {
        messageRateLimit.delete(userId)
      }
    }

    // Clean up old connection attempts
    for (const [ip, attempts] of connectionAttempts.entries()) {
      if ((now - attempts.lastAttempt) > CONNECTION_COOLDOWN) {
        connectionAttempts.delete(ip)
      }
    }

    // Limit message history to prevent memory leaks
    for (const [roomId, messages] of this.messageHistory.entries()) {
      if (messages.length > 1000) {
        this.messageHistory.set(roomId, messages.slice(-500))
      }
    }
  }

  private initializeRooms() {
    const defaultRooms = [
      { id: 'global', name: 'Global Chat', type: 'global' as const },
      { id: 'slots', name: 'Slots Chat', type: 'game' as const },
      { id: 'blackjack', name: 'Blackjack Chat', type: 'game' as const },
      { id: 'roulette', name: 'Roulette Chat', type: 'game' as const },
      { id: 'poker', name: 'Poker Chat', type: 'game' as const },
      { id: 'dice', name: 'Dice Chat', type: 'game' as const },
      { id: 'crash', name: 'Crash Chat', type: 'game' as const }
    ]

    defaultRooms.forEach(room => {
      this.rooms.set(room.id, {
        ...room,
        users: new Map(),
        messages: [],
        maxMessages: 100
      })
      this.messageHistory.set(room.id, [])
    })
  }

  private setupSocketHandlers() {
    this.io.on('connection', (socket) => {
      const clientIP = socket.handshake.address
      console.log('User connected to chat:', socket.id, 'from IP:', clientIP)

      // Check connection rate limiting
      const now = Date.now()
      const attempts = connectionAttempts.get(clientIP) || { count: 0, lastAttempt: 0 }
      
      if (attempts.count >= MAX_CONNECTION_ATTEMPTS && (now - attempts.lastAttempt) < CONNECTION_COOLDOWN) {
        socket.emit('connection_error', 'Too many connection attempts. Please try again later.')
        socket.disconnect()
        return
      }

      // Reset attempts if cooldown period has passed
      if ((now - attempts.lastAttempt) >= CONNECTION_COOLDOWN) {
        attempts.count = 0
      }

      attempts.count++
      attempts.lastAttempt = now
      connectionAttempts.set(clientIP, attempts)

      // Authenticate user
      socket.on('authenticate', async (token: string) => {
        try {
          if (!token || typeof token !== 'string') {
            socket.emit('auth_error', 'Invalid token format')
            return
          }

          const decoded = jwt.verify(token, JWT_SECRET) as { userId: number }
          const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: { id: true, email: true, role: true, isActive: true, username: true }
          })

          if (!user || !user.isActive) {
            socket.emit('auth_error', 'Invalid or inactive user')
            return
          }

          // Check if user is already connected from another socket
          const existingUser = Array.from(this.connectedUsers.values()).find(u => u.id === user.id)
          if (existingUser) {
            // Disconnect the old socket
            const oldSocket = this.io.sockets.sockets.get(existingUser.socketId)
            if (oldSocket) {
              oldSocket.emit('auth_error', 'Logged in from another location')
              oldSocket.disconnect()
            }
            this.connectedUsers.delete(existingUser.socketId)
          }

          const chatUser: ChatUser = {
            id: user.id,
            email: user.email,
            role: user.role,
            socketId: socket.id,
            currentRoom: 'global',
            isMuted: false
          }

          this.connectedUsers.set(socket.id, chatUser)
          socket.emit('authenticated', { user: chatUser })

          // Join global room by default
          this.joinRoom(socket, 'global')

          // Reset connection attempts on successful auth
          connectionAttempts.delete(clientIP)

        } catch (error) {
          socket.emit('auth_error', 'Authentication failed')
        }
      })

      // Join room
      socket.on('join_room', (roomId: string) => {
        this.joinRoom(socket, roomId)
      })

      // Leave room
      socket.on('leave_room', (roomId: string) => {
        this.leaveRoom(socket, roomId)
      })

      // Send message
      socket.on('send_message', async (data: { message: string, room: string }) => {
        await this.handleSendMessage(socket, data)
      })

      // Admin actions
      socket.on('delete_message', async (data: { messageId: number, room: string }) => {
        await this.handleDeleteMessage(socket, data)
      })

      socket.on('mute_user', async (data: { userId: number, duration: number, room: string }) => {
        await this.handleMuteUser(socket, data)
      })

      socket.on('unmute_user', async (data: { userId: number, room: string }) => {
        await this.handleUnmuteUser(socket, data)
      })

      // Get chat history
      socket.on('get_history', (roomId: string) => {
        this.sendChatHistory(socket, roomId)
      })

      // Disconnect
      socket.on('disconnect', () => {
        this.handleDisconnect(socket)
      })
    })
  }

  private joinRoom(socket: any, roomId: string) {
    const user = this.connectedUsers.get(socket.id)
    if (!user) return

    const room = this.rooms.get(roomId)
    if (!room) {
      socket.emit('error', 'Room not found')
      return
    }

    // Leave current room if different
    if (user.currentRoom !== roomId) {
      this.leaveRoom(socket, user.currentRoom)
    }

    // Join new room
    socket.join(roomId)
    user.currentRoom = roomId
    room.users.set(user.id, user)

    // Send room info
    socket.emit('joined_room', {
      room: {
        id: room.id,
        name: room.name,
        type: room.type
      },
      users: Array.from(room.users.values()).map(u => ({
        id: u.id,
        email: u.email,
        role: u.role
      }))
    })

    // Send recent messages
    this.sendChatHistory(socket, roomId)

    // Notify room about new user
    socket.to(roomId).emit('user_joined', {
      id: user.id,
      email: user.email,
      role: user.role
    })

    // Update online users count
    this.broadcastRoomUsers(roomId)
  }

  private leaveRoom(socket: any, roomId: string) {
    const user = this.connectedUsers.get(socket.id)
    if (!user) return

    const room = this.rooms.get(roomId)
    if (!room) return

    socket.leave(roomId)
    room.users.delete(user.id)

    // Notify room about user leaving
    socket.to(roomId).emit('user_left', {
      id: user.id,
      email: user.email
    })

    // Update online users count
    this.broadcastRoomUsers(roomId)
  }

  private async handleSendMessage(socket: any, data: { message: string, room: string }) {
    const user = this.connectedUsers.get(socket.id)
    if (!user) return

    const room = this.rooms.get(data.room)
    if (!room) {
      socket.emit('error', 'Room not found')
      return
    }

    // Check rate limiting
    const now = Date.now()
    const userRateLimit = messageRateLimit.get(user.id) || { count: 0, resetTime: now + RATE_LIMIT_WINDOW }
    
    if (now > userRateLimit.resetTime) {
      userRateLimit.count = 0
      userRateLimit.resetTime = now + RATE_LIMIT_WINDOW
    }

    if (userRateLimit.count >= MAX_MESSAGES_PER_MINUTE) {
      socket.emit('error', 'Message rate limit exceeded. Please slow down.')
      return
    }

    userRateLimit.count++
    messageRateLimit.set(user.id, userRateLimit)

    // Check if user is muted
    if (user.isMuted && user.mutedUntil && user.mutedUntil > new Date()) {
      socket.emit('error', 'You are muted')
      return
    }

    // Validate message
    if (!data.message || typeof data.message !== 'string') {
      socket.emit('error', 'Invalid message format')
      return
    }

    const trimmedMessage = data.message.trim()
    if (!trimmedMessage || trimmedMessage.length > 500) {
      socket.emit('error', 'Message must be between 1 and 500 characters')
      return
    }

    // Check for profanity and spam
    const lowerMessage = trimmedMessage.toLowerCase()
    const containsProfanity = PROFANITY_WORDS.some(word => lowerMessage.includes(word))
    
    if (containsProfanity) {
      socket.emit('error', 'Message contains inappropriate content')
      return
    }

    // Check for spam (repeated characters or messages)
    if (/(.)\1{10,}/.test(trimmedMessage)) {
      socket.emit('error', 'Message appears to be spam')
      return
    }

    // Save to database first to get the ID
    let savedMessage
    try {
      savedMessage = await prisma.chatMessage.create({

        data: {
          userId: user.id,
          username: user.email,
          message: trimmedMessage,
          room: data.room,
          createdAt: new Date()
        }
      })
    } catch (error) {
      console.error('Failed to save chat message:', error)
      return
    }

    // Create message object with database ID
    const message: ChatMessage = {
      id: savedMessage.id,
      userId: user.id,
      username: user.email,
      message: trimmedMessage,
      timestamp: savedMessage.createdAt,
      room: data.room,
      isDeleted: false
    }

    // Add to room messages
    room.messages.push(message)
    if (room.messages.length > room.maxMessages) {
      room.messages.shift()
    }

    // Add to history
    const history = this.messageHistory.get(data.room) || []
    history.push(message)
    this.messageHistory.set(data.room, history)

    // Broadcast message to room
    this.io.to(data.room).emit('new_message', message)
  }

  private async handleDeleteMessage(socket: any, data: { messageId: number, room: string }) {
    const user = this.connectedUsers.get(socket.id)
    if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN' && user.role !== 'MODERATOR')) {
      socket.emit('error', 'Insufficient permissions')
      return
    }

    const room = this.rooms.get(data.room)
    if (!room) return

    // Find and mark message as deleted
    const messageIndex = room.messages.findIndex(m => m.id === data.messageId)
    if (messageIndex !== -1) {
      room.messages[messageIndex].isDeleted = true
      room.messages[messageIndex].deletedBy = user.id
      room.messages[messageIndex].message = '[Message deleted by moderator]'

      // Update in database
      try {
        await prisma.chatMessage.update({

          where: { id: data.messageId },
          data: {
            isDeleted: true,
            deletedBy: user.id,
            message: '[Message deleted by moderator]'
          }
        })
      } catch (error) {
        console.error('Failed to update deleted message:', error)
      }

      // Broadcast deletion
      this.io.to(data.room).emit('message_deleted', {
        messageId: data.messageId,
        deletedBy: user.id
      })
    }
  }

  private async handleMuteUser(socket: any, data: { userId: number, duration: number, room: string }) {
    const admin = this.connectedUsers.get(socket.id)
    if (!admin || (admin.role !== 'ADMIN' && admin.role !== 'SUPER_ADMIN' && admin.role !== 'MODERATOR')) {
      socket.emit('error', 'Insufficient permissions')
      return
    }

    // Find user to mute
    const userToMute = Array.from(this.connectedUsers.values()).find(u => u.id === data.userId)
    if (userToMute) {
      userToMute.isMuted = true
      userToMute.mutedUntil = new Date(Date.now() + data.duration * 60000) // duration in minutes

      // Notify the muted user
      this.io.to(userToMute.socketId).emit('muted', {
        duration: data.duration,
        mutedBy: admin.email,
        until: userToMute.mutedUntil
      })

      // Notify room
      this.io.to(data.room).emit('user_muted', {
        userId: data.userId,
        mutedBy: admin.id,
        duration: data.duration
      })
    }
  }

  private async handleUnmuteUser(socket: any, data: { userId: number, room: string }) {
    const admin = this.connectedUsers.get(socket.id)
    if (!admin || (admin.role !== 'ADMIN' && admin.role !== 'SUPER_ADMIN' && admin.role !== 'MODERATOR')) {
      socket.emit('error', 'Insufficient permissions')
      return
    }

    // Find user to unmute
    const userToUnmute = Array.from(this.connectedUsers.values()).find(u => u.id === data.userId)
    if (userToUnmute) {
      userToUnmute.isMuted = false
      userToUnmute.mutedUntil = undefined

      // Notify the unmuted user
      this.io.to(userToUnmute.socketId).emit('unmuted', {
        unmutedBy: admin.email
      })

      // Notify room
      this.io.to(data.room).emit('user_unmuted', {
        userId: data.userId,
        unmutedBy: admin.id
      })
    }
  }

  private sendChatHistory(socket: any, roomId: string) {
    const room = this.rooms.get(roomId)
    if (!room) return

    socket.emit('chat_history', {
      room: roomId,
      messages: room.messages.slice(-50) // Send last 50 messages
    })
  }

  private broadcastRoomUsers(roomId: string) {
    const room = this.rooms.get(roomId)
    if (!room) return

    const users = Array.from(room.users.values()).map(u => ({
      id: u.id,
      email: u.email,
      role: u.role
    }))

    this.io.to(roomId).emit('room_users_updated', {
      room: roomId,
      users,
      count: users.length
    })
  }

  private handleDisconnect(socket: any) {
    const user = this.connectedUsers.get(socket.id)
    if (!user) return

    // Remove from current room
    this.leaveRoom(socket, user.currentRoom)

    // Remove from connected users
    this.connectedUsers.delete(socket.id)

    console.log('User disconnected from chat:', socket.id)
  }

  // Public methods for integration
  public getRoomUsers(roomId: string) {
    const room = this.rooms.get(roomId)
    return room ? Array.from(room.users.values()) : []
  }

  public getRoomMessages(roomId: string, limit: number = 50) {
    const room = this.rooms.get(roomId)
    return room ? room.messages.slice(-limit) : []
  }

  public broadcastSystemMessage(roomId: string, message: string) {
    const systemMessage: ChatMessage = {
      userId: 0,
      username: 'System',
      message,
      timestamp: new Date(),
      room: roomId,
      isDeleted: false
    }

    const room = this.rooms.get(roomId)
    if (room) {
      room.messages.push(systemMessage)
      if (room.messages.length > room.maxMessages) {
        room.messages.shift()
      }
    }

    this.io.to(roomId).emit('new_message', systemMessage)
  }
}
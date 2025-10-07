import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../auth/useAuth'
import { io, Socket } from 'socket.io-client'
import ChatMessage from './ChatMessage'
import ChatInput from './ChatInput'

export interface ChatMessage {
  id?: number
  userId: number
  username: string
  message: string
  timestamp: Date
  room: string
  isDeleted?: boolean
  deletedBy?: number
}

export interface ChatRoomProps {
  room: string
  title: string
}

export default function ChatRoom({ room, title }: ChatRoomProps) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [onlineUsers, setOnlineUsers] = useState<string[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    if (!user) return

    // Connect to WebSocket server
    const connectWebSocket = () => {
      try {
        const socket = io('http://localhost:4000', {
          auth: {
            token: localStorage.getItem('token')
          }
        })

        socketRef.current = socket

        socket.on('connect', () => {
          console.log('Connected to chat server')
          setIsConnected(true)
        })

        socket.on('authenticated', (data) => {
          console.log('Authenticated:', data)
          // Join the specific room
          socket.emit('join_room', room)
        })

        socket.on('auth_error', (error) => {
          console.error('Authentication error:', error)
          setIsConnected(false)
        })

        socket.on('room_joined', (data) => {
          console.log('Joined room:', data)
          setMessages(data.messages || [])
          setOnlineUsers(data.users || [])
        })

        socket.on('new_message', (message: ChatMessage) => {
          setMessages(prev => [...prev, message])
        })

        socket.on('message_deleted', (data) => {
          setMessages(prev => prev.map(msg => 
            msg.id === data.messageId 
              ? { ...msg, isDeleted: true, message: '[Message deleted by moderator]' }
              : msg
          ))
        })

        socket.on('user_joined', (data) => {
          setOnlineUsers(prev => [...prev, data.username])
        })

        socket.on('user_left', (data) => {
          setOnlineUsers(prev => prev.filter(u => u !== data.username))
        })

        socket.on('disconnect', () => {
          console.log('Disconnected from chat server')
          setIsConnected(false)
        })

        // Authenticate with the server
        const token = localStorage.getItem('token')
        if (token) {
          socket.emit('authenticate', token)
        }

        return () => {
          socket.disconnect()
        }
      } catch (error) {
        console.error('WebSocket connection error:', error)
        setIsConnected(false)
      }
    }

    const cleanup = connectWebSocket()
    return cleanup
  }, [user, room])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSendMessage = (message: string) => {
    if (!user || !isConnected || !socketRef.current) return

    socketRef.current.emit('send_message', {
      message,
      room
    })
  }

  const handleDeleteMessage = (messageId: number) => {
    if (!user || !isConnected || !socketRef.current) return

    socketRef.current.emit('delete_message', {
      messageId,
      room
    })
  }

  const handleMuteUser = (userId: number, duration: number) => {
    if (!user || !isConnected || !socketRef.current) return

    socketRef.current.emit('mute_user', {
      userId,
      duration,
      room
    })
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        Please log in to access chat
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <div>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="text-sm text-gray-400">
            {onlineUsers.length} online • {isConnected ? 'Connected' : 'Disconnected'}
          </p>
        </div>
        <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((message) => (
          <ChatMessage
            key={message.id || `${message.userId}-${message.timestamp}`}
            message={message}
            userId={user.id}
            avatar={`https://api.dicebear.com/7.x/avataaars/svg?seed=${message.username}`}
            onDelete={handleDeleteMessage}
            onMute={handleMuteUser}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-700">
        <ChatInput onSendMessage={handleSendMessage} disabled={!isConnected} />
      </div>
    </div>
  )
}
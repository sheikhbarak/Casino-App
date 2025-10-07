import { useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { isAdmin } from '../utils/adminUtils'

interface ChatMessage {
  id?: number
  userId: number
  username: string
  message: string
  timestamp: Date
  room: string
  isDeleted?: boolean
  deletedBy?: number
}

interface ChatMessageProps {
  message: ChatMessage
  userId: number
  avatar?: string
  onDelete?: (messageId: number) => void
  onMute?: (userId: number, duration: number) => void
}

export default function ChatMessage({ 
  message,
  userId: currentUserId,
  avatar,
  onDelete,
  onMute 
}: ChatMessageProps) {
  const { user } = useAuth()
  const [showActions, setShowActions] = useState(false)
  const isUserAdmin = user && isAdmin(user)
  const isSystem = message.userId === 0 // System messages have userId 0

  // Format message with basic markdown and emoji support
  const formatMessage = (text: string) => {
    return text
      // Bold text **text**
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Italic text *text*
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      // Code `code`
      .replace(/`(.*?)`/g, '<code class="bg-gray-700 px-1 rounded text-sm">$1</code>')
      // Convert common emoji shortcuts
      .replace(/:smile:/g, '😊')
      .replace(/:laugh:/g, '😂')
      .replace(/:heart:/g, '❤️')
      .replace(/:fire:/g, '🔥')
      .replace(/:money:/g, '💰')
      .replace(/:win:/g, '🎉')
      .replace(/:lose:/g, '😢')
      .replace(/:dice:/g, '🎲')
      .replace(/:cards:/g, '🃏')
      .replace(/:slots:/g, '🎰')
      .replace(/:rocket:/g, '🚀')
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const getUserColor = (username: string) => {
    // Generate consistent color based on username
    const colors = [
      'text-blue-400', 'text-green-400', 'text-yellow-400', 
      'text-purple-400', 'text-pink-400', 'text-indigo-400',
      'text-red-400', 'text-orange-400', 'text-cyan-400'
    ]
    const hash = username.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0)
      return a & a
    }, 0)
    return colors[Math.abs(hash) % colors.length]
  }

  if (isSystem) {
    return (
      <div className="flex justify-center my-2">
        <div className="glass-effect px-3 py-1 rounded-full text-xs text-gray-400">
          <span dangerouslySetInnerHTML={{ __html: formatMessage(message.message) }} />
        </div>
      </div>
    )
  }

  return (
    <div 
      className="group flex items-start space-x-3 p-2 hover:bg-black/20 rounded-lg transition-colors"
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full glass-effect flex items-center justify-center text-sm font-bold ${getUserColor(message.username)}`}>
        {message.username.charAt(0).toUpperCase()}
      </div>

      {/* Message Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline space-x-2">
          <span className={`font-semibold text-sm ${getUserColor(message.username)}`}>
            {message.username}
          </span>
          <span className="text-xs text-gray-500">
            {formatTime(message.timestamp)}
          </span>
        </div>
        <div 
          className="text-gray-200 text-sm mt-1 break-words"
          dangerouslySetInnerHTML={{ __html: formatMessage(message.message) }}
        />
      </div>

      {/* Admin Actions */}
      {isUserAdmin && showActions && (
        <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onDelete && message.id && (
            <button
              onClick={() => onDelete(message.id!)}
              className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded transition-colors"
              title="Delete message"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
          {onMute && message.userId !== currentUserId && (
            <button
              onClick={() => onMute(message.userId, 300)} // 5 minute mute
              className="p-1 text-yellow-400 hover:text-yellow-300 hover:bg-yellow-500/20 rounded transition-colors"
              title="Mute user"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
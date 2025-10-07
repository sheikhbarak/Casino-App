import { useState, useRef, type KeyboardEvent } from 'react'
import { useAuth } from '../auth/useAuth'

interface ChatInputProps {
  onSendMessage: (message: string) => void
  disabled?: boolean
  placeholder?: string
}

export default function ChatInput({ onSendMessage, disabled = false, placeholder = "Type a message..." }: ChatInputProps) {
  const { user } = useAuth()
  const [message, setMessage] = useState('')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const emojis = [
    '😊', '😂', '❤️', '🔥', '💰', '🎉', '😢', '👍', '👎', '🎲',
    '🃏', '🎰', '🚀', '💎', '👑', '🏆', '⭐', '💯', '🎯', '🎪',
    '🎭', '🎨', '🎵', '⚡', '💫', '🌟', '✨', '🎊', '🎈', '🎁'
  ]

  const formatShortcuts = [
    { label: 'Bold', shortcut: '**text**', icon: 'B' },
    { label: 'Italic', shortcut: '*text*', icon: 'I' },
    { label: 'Code', shortcut: '`code`', icon: '</>' }
  ]

  const handleSend = () => {
    if (!message.trim() || disabled || !user) return
    
    onSendMessage(message.trim())
    setMessage('')
    setShowEmojiPicker(false)
  }

  const handleKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const insertText = (text: string) => {
    const input = inputRef.current
    if (!input) return

    const start = input.selectionStart || 0
    const end = input.selectionEnd || 0
    const newMessage = message.substring(0, start) + text + message.substring(end)
    
    setMessage(newMessage)
    
    // Focus and set cursor position after the inserted text
    setTimeout(() => {
      input.focus()
      input.setSelectionRange(start + text.length, start + text.length)
    }, 0)
  }

  const insertEmoji = (emoji: string) => {
    insertText(emoji)
    setShowEmojiPicker(false)
  }

  const insertFormat = (format: string) => {
    if (format.includes('text')) {
      const start = inputRef.current?.selectionStart || 0
      const end = inputRef.current?.selectionEnd || 0
      const selectedText = message.substring(start, end) || 'text'
      const formattedText = format.replace('text', selectedText)
      
      const newMessage = message.substring(0, start) + formattedText + message.substring(end)
      setMessage(newMessage)
      
      setTimeout(() => {
        inputRef.current?.focus()
        const newPos = start + formattedText.length
        inputRef.current?.setSelectionRange(newPos, newPos)
      }, 0)
    } else {
      insertText(format)
    }
  }

  if (!user) {
    return (
      <div className="p-4 glass-effect rounded-lg text-center">
        <p className="text-gray-400 text-sm">Please log in to join the chat</p>
      </div>
    )
  }

  return (
    <div className="relative">
      {/* Emoji Picker */}
      {showEmojiPicker && (
        <div className="absolute bottom-full left-0 mb-2 glass-effect rounded-lg p-3 shadow-xl z-50 w-80">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-sm font-semibold text-gray-300">Emojis</h4>
            <button
              onClick={() => setShowEmojiPicker(false)}
              className="text-gray-400 hover:text-gray-300"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="grid grid-cols-10 gap-1 max-h-32 overflow-y-auto">
            {emojis.map((emoji, index) => (
              <button
                key={index}
                onClick={() => insertEmoji(emoji)}
                className="p-1 hover:bg-gold/20 rounded text-lg transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Container */}
      <div className="glass-effect rounded-lg p-3">
        {/* Formatting Tools */}
        <div className="flex items-center space-x-2 mb-2 pb-2 border-b border-gray-600">
          {formatShortcuts.map((format, index) => (
            <button
              key={index}
              onClick={() => insertFormat(format.shortcut)}
              className="px-2 py-1 text-xs glass-effect rounded hover:glass-gold transition-colors"
              title={format.label}
            >
              {format.icon}
            </button>
          ))}
          <div className="flex-1" />
          <button
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="p-1 text-gray-400 hover:text-gold transition-colors"
            title="Add emoji"
          >
            😊
          </button>
        </div>

        {/* Message Input */}
        <div className="flex items-center space-x-3">
          <input
            ref={inputRef}
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={placeholder}
            disabled={disabled}
            className="flex-1 bg-transparent text-gray-200 placeholder-gray-500 focus:outline-none"
            maxLength={500}
          />
          <button
            onClick={handleSend}
            disabled={!message.trim() || disabled}
            className="px-4 py-2 bg-gradient-to-r from-gold to-orange text-black font-semibold rounded-lg hover:shadow-gold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Send
          </button>
        </div>

        {/* Character Count */}
        <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
          <div>
            Use **bold**, *italic*, `code` for formatting
          </div>
          <div>
            {message.length}/500
          </div>
        </div>
      </div>
    </div>
  )
}
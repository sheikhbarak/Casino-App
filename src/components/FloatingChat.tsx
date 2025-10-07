import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import ChatRoom from './ChatRoom';
import Leaderboards from './Leaderboards';
import { AdminModerationTools } from './AdminModerationTools';
import { useAuth } from '../auth/useAuth';

export const FloatingChat: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'leaderboard' | 'moderation'>('chat');
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();
  const { user } = useAuth();

  // Determine current room based on route
  const getCurrentRoom = () => {
    const path = location.pathname;
    if (path === '/slots') return 'slots';
    if (path === '/blackjack') return 'blackjack';
    if (path === '/roulette') return 'roulette';
    if (path === '/poker') return 'poker';
    if (path === '/dice') return 'dice';
    if (path === '/crash') return 'crash';
    return 'global';
  };

  const currentRoom = getCurrentRoom();

  // Mock unread count simulation
  useEffect(() => {
    if (!isOpen) {
      const interval = setInterval(() => {
        setUnreadCount(prev => Math.min(prev + Math.floor(Math.random() * 2), 99));
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [isOpen]);

  // Reset unread count when opening chat
  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      setUnreadCount(0);
    }
  }, [isOpen, activeTab]);

  const getRoomDisplayName = (room: string) => {
    const roomNames: Record<string, string> = {
      global: 'Global Chat',
      slots: 'Slots Room',
      blackjack: 'Blackjack Room',
      roulette: 'Roulette Room',
      poker: 'Poker Room',
      dice: 'Dice Room',
      crash: 'Crash Room',
    };
    return roomNames[room] || 'Chat';
  };

  const isAdmin = user && ['ADMIN', 'SUPER_ADMIN'].includes(user.role);

  return (
    <>
      {/* Floating Chat Panel */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 w-96 h-96 bg-gray-800 rounded-lg shadow-2xl border border-gray-700 z-40 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-700">
            <div className="flex space-x-2">
              <button
                onClick={() => setActiveTab('chat')}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  activeTab === 'chat'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                💬 Chat
              </button>
              <button
                onClick={() => setActiveTab('leaderboard')}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  activeTab === 'leaderboard'
                    ? 'bg-yellow-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                🏆 Leaderboard
              </button>
              {isAdmin && (
                <button
                  onClick={() => setActiveTab('moderation')}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    activeTab === 'moderation'
                      ? 'bg-red-600 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  🛡️ Mod
                </button>
              )}
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-white"
            >
              ✕
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'chat' && (
              <ChatRoom
                room={currentRoom}
                title={getRoomDisplayName(currentRoom)}
              />
            )}
            {activeTab === 'leaderboard' && (
              <div className="h-full">
                <Leaderboards />
              </div>
            )}
            {activeTab === 'moderation' && isAdmin && (
              <AdminModerationTools
                isOpen={true}
                onClose={() => setActiveTab('chat')}
              />
            )}
          </div>
        </div>
      )}

      {/* Floating Chat Button */}
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`relative w-14 h-14 rounded-full shadow-lg transition-all duration-300 hover:scale-110 ${
            isOpen
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {isOpen ? (
            <span className="text-white text-xl">✕</span>
          ) : (
            <>
              <span className="text-white text-xl">💬</span>
              {unreadCount > 0 && (
                <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold animate-pulse">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </div>
              )}
            </>
          )}
        </button>
      </div>

      {/* Room Indicator */}
      {isOpen && activeTab === 'chat' && (
        <div className="fixed bottom-20 right-4 mb-2 mr-2">
          <div className="bg-gray-700 text-white text-xs px-2 py-1 rounded-full">
            {getRoomDisplayName(currentRoom)}
          </div>
        </div>
      )}
    </>
  );
};
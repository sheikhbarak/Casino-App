import React, { useState, useEffect } from 'react';
import { useAuth } from '../auth/useAuth';

interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  message: string;
  room: string;
  isSystem: boolean;
  isDeleted: boolean;
  deletedBy?: string;
  deletedAt?: string;
  createdAt: string;
}

interface MutedUser {
  id: string;
  username: string;
  mutedBy: string;
  mutedAt: string;
  mutedUntil: string;
  reason: string;
}

interface AdminModerationToolsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminModerationTools: React.FC<AdminModerationToolsProps> = ({
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'messages' | 'users' | 'reports'>('messages');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [mutedUsers, setMutedUsers] = useState<MutedUser[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  // Mock data for demonstration
  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      // Simulate API call
      setTimeout(() => {
        setChatMessages([
          {
            id: '1',
            userId: '123',
            username: 'player1@example.com',
            message: 'This is a test message',
            room: 'global',
            isSystem: false,
            isDeleted: false,
            createdAt: new Date().toISOString(),
          },
          {
            id: '2',
            userId: '124',
            username: 'player2@example.com',
            message: 'Another message in slots room',
            room: 'slots',
            isSystem: false,
            isDeleted: false,
            createdAt: new Date(Date.now() - 300000).toISOString(),
          },
          {
            id: '3',
            userId: '125',
            username: 'player3@example.com',
            message: 'Deleted message example',
            room: 'global',
            isSystem: false,
            isDeleted: true,
            deletedBy: user?.id.toString(),
            deletedAt: new Date().toISOString(),
            createdAt: new Date(Date.now() - 600000).toISOString(),
          },
        ]);

        setMutedUsers([
          {
            id: '126',
            username: 'spammer@example.com',
            mutedBy: user?.id.toString() || 'admin',
            mutedAt: new Date(Date.now() - 3600000).toISOString(),
            mutedUntil: new Date(Date.now() + 3600000).toISOString(),
            reason: 'Spam messages',
          },
        ]);
        setLoading(false);
      }, 1000);
    }
  }, [isOpen, user?.id]);

  const handleDeleteMessage = async (messageId: string) => {
    if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return;

    try {
      // In a real app, this would be an API call
      setChatMessages(prev =>
        prev.map(msg =>
          msg.id === messageId
            ? {
                ...msg,
                isDeleted: true,
                deletedBy: user.id.toString(),
                deletedAt: new Date().toISOString(),
              }
            : msg
        )
      );
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  };

  const handleMuteUser = async (userId: string, username: string, duration: number, reason: string) => {
    if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return;

    try {
      const mutedUntil = new Date(Date.now() + duration * 60 * 1000);
      const newMutedUser: MutedUser = {
        id: userId,
        username,
        mutedBy: user.id.toString(),
        mutedAt: new Date().toISOString(),
        mutedUntil: mutedUntil.toISOString(),
        reason,
      };

      setMutedUsers(prev => [...prev, newMutedUser]);
    } catch (error) {
      console.error('Failed to mute user:', error);
    }
  };

  const handleUnmuteUser = async (userId: string) => {
    if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return;

    try {
      setMutedUsers(prev => prev.filter(mutedUser => mutedUser.id !== userId));
    } catch (error) {
      console.error('Failed to unmute user:', error);
    }
  };

  const filteredMessages = chatMessages.filter(msg => {
    const matchesRoom = selectedRoom === 'all' || msg.room === selectedRoom;
    const matchesSearch = msg.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         msg.username.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesRoom && matchesSearch;
  });

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  if (!isOpen) return null;

  if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
          <h2 className="text-xl font-bold text-white mb-4">Access Denied</h2>
          <p className="text-gray-300 mb-4">You don't have permission to access moderation tools.</p>
          <button
            onClick={onClose}
            className="w-full bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg w-full max-w-6xl h-5/6 mx-4 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <h2 className="text-2xl font-bold text-white">Admin Moderation Tools</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-2xl"
          >
            ×
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-700">
          {[
            { id: 'messages', label: 'Chat Messages' },
            { id: 'users', label: 'Muted Users' },
            { id: 'reports', label: 'Reports' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-6 py-3 font-medium transition-colors ${
                activeTab === tab.id
                  ? 'text-blue-400 border-b-2 border-blue-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'messages' && (
            <div className="h-full flex flex-col">
              {/* Filters */}
              <div className="p-4 border-b border-gray-700 flex gap-4">
                <select
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                  className="bg-gray-700 text-white px-3 py-2 rounded border border-gray-600"
                >
                  <option value="all">All Rooms</option>
                  <option value="global">Global</option>
                  <option value="slots">Slots</option>
                  <option value="blackjack">Blackjack</option>
                  <option value="roulette">Roulette</option>
                  <option value="poker">Poker</option>
                  <option value="dice">Dice</option>
                  <option value="crash">Crash</option>
                </select>
                <input
                  type="text"
                  placeholder="Search messages or users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="flex-1 bg-gray-700 text-white px-3 py-2 rounded border border-gray-600"
                />
              </div>

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto p-4">
                {loading ? (
                  <div className="text-center text-gray-400 py-8">Loading messages...</div>
                ) : filteredMessages.length === 0 ? (
                  <div className="text-center text-gray-400 py-8">No messages found</div>
                ) : (
                  <div className="space-y-3">
                    {filteredMessages.map(message => (
                      <div
                        key={message.id}
                        className={`p-4 rounded-lg border ${
                          message.isDeleted
                            ? 'bg-red-900 bg-opacity-20 border-red-700'
                            : 'bg-gray-700 border-gray-600'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-white">{message.username}</span>
                              <span className="text-xs text-gray-400">#{message.room}</span>
                              <span className="text-xs text-gray-400">{formatTime(message.createdAt)}</span>
                              {message.isDeleted && (
                                <span className="text-xs text-red-400 font-medium">DELETED</span>
                              )}
                            </div>
                            <p className={`text-sm ${message.isDeleted ? 'text-gray-500 line-through' : 'text-gray-300'}`}>
                              {message.message}
                            </p>
                            {message.isDeleted && message.deletedAt && (
                              <p className="text-xs text-red-400 mt-1">
                                Deleted at {formatTime(message.deletedAt)}
                              </p>
                            )}
                          </div>
                          {!message.isDeleted && (
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleDeleteMessage(message.id)}
                                className="text-red-400 hover:text-red-300 text-sm px-2 py-1 rounded border border-red-600 hover:bg-red-600 hover:bg-opacity-20 transition-colors"
                              >
                                Delete
                              </button>
                              <button
                                onClick={() => handleMuteUser(message.userId, message.username, 60, 'Manual mute')}
                                className="text-yellow-400 hover:text-yellow-300 text-sm px-2 py-1 rounded border border-yellow-600 hover:bg-yellow-600 hover:bg-opacity-20 transition-colors"
                              >
                                Mute 1h
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="h-full flex flex-col">
              <div className="p-4 border-b border-gray-700">
                <h3 className="text-lg font-medium text-white">Muted Users</h3>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {mutedUsers.length === 0 ? (
                  <div className="text-center text-gray-400 py-8">No muted users</div>
                ) : (
                  <div className="space-y-3">
                    {mutedUsers.map(mutedUser => (
                      <div key={mutedUser.id} className="p-4 bg-gray-700 rounded-lg border border-gray-600">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-medium text-white">{mutedUser.username}</h4>
                            <p className="text-sm text-gray-400">Reason: {mutedUser.reason}</p>
                            <p className="text-sm text-gray-400">Muted until: {formatTime(mutedUser.mutedUntil)}</p>
                            <p className="text-sm text-gray-400">Muted by: {mutedUser.mutedBy}</p>
                          </div>
                          <button
                            onClick={() => handleUnmuteUser(mutedUser.id)}
                            className="text-green-400 hover:text-green-300 text-sm px-3 py-1 rounded border border-green-600 hover:bg-green-600 hover:bg-opacity-20 transition-colors"
                          >
                            Unmute
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="h-full flex flex-col items-center justify-center">
              <div className="text-center text-gray-400">
                <h3 className="text-lg font-medium mb-2">Reports</h3>
                <p>User reporting system coming soon...</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
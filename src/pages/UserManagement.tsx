import { useState, useEffect } from 'react'
import { api } from '../api'
import { formatRole, getRoleColor, hasPermission } from '../utils/adminUtils'
import { useAuth } from '../auth/useAuth'
import type { User, UserRole } from '../auth/useAuth'

interface UserWithStats {
  id: string
  username: string
  email: string
  balance: number
  role: UserRole
  isActive: boolean
  totalDeposits: number
  totalWithdrawals: number
  gamesPlayed: number
  lastActive: string
}

export function UserManagement() {
  const { user } = useAuth()
  const [users, setUsers] = useState<UserWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState<UserRole | 'ALL'>('ALL')
  const [editingUser, setEditingUser] = useState<UserWithStats | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showTransactionModal, setShowTransactionModal] = useState(false)
  const [showPasswordResetModal, setShowPasswordResetModal] = useState(false)
  const [selectedUserForTransactions, setSelectedUserForTransactions] = useState<UserWithStats | null>(null)
  const [selectedUserForPasswordReset, setSelectedUserForPasswordReset] = useState<UserWithStats | null>(null)
  const [transactions, setTransactions] = useState<any[]>([])
  const [transactionLoading, setTransactionLoading] = useState(false)

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const data = await api('/api/admin/users')
      setUsers(data.users)
      setError(null)
    } catch (err) {
      setError('Failed to fetch users')
      console.error('Error fetching users:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateUser = async (userId: string, updates: Partial<User>) => {
    try {
      await api(`/api/admin/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      await fetchUsers()
      setShowEditModal(false)
      setEditingUser(null)
    } catch (err) {
      console.error('Error updating user:', err)
      alert('Failed to update user')
    }
  }

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return
    }

    try {
      await api(`/api/admin/users/${userId}`, {
        method: 'DELETE'
      })
      await fetchUsers()
    } catch (err) {
      console.error('Error deleting user:', err)
      alert('Failed to delete user')
    }
  }

  const handleBanUser = async (userId: string, username: string) => {
    const reason = prompt(`Enter reason for banning ${username}:`)
    if (reason === null) return // User cancelled

    try {
      await api(`/api/admin/users/${userId}/ban`, {
        method: 'POST',
        body: JSON.stringify({ reason })
      })
      await fetchUsers()
    } catch (err) {
      console.error('Error banning user:', err)
      alert('Failed to ban user')
    }
  }

  const handleUnbanUser = async (userId: string, username: string) => {
    if (!confirm(`Are you sure you want to unban ${username}?`)) {
      return
    }

    try {
      await api(`/api/admin/users/${userId}/unban`, {
        method: 'POST'
      })
      await fetchUsers()
    } catch (err) {
      console.error('Error unbanning user:', err)
      alert('Failed to unban user')
    }
  }

  const handleViewTransactions = async (user: UserWithStats) => {
    setSelectedUserForTransactions(user)
    setShowTransactionModal(true)
    setTransactionLoading(true)
    
    try {
      const data = await api(`/api/admin/users/${user.id}/transactions?limit=50`)
      setTransactions(data.transactions)
    } catch (err) {
      console.error('Error fetching transactions:', err)
      alert('Failed to fetch transaction history')
    } finally {
      setTransactionLoading(false)
    }
  }

  const handlePasswordReset = async (newPassword: string) => {
    if (!selectedUserForPasswordReset) return

    try {
      await api(`/api/admin/users/${selectedUserForPasswordReset.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword })
      })
      setShowPasswordResetModal(false)
      setSelectedUserForPasswordReset(null)
      alert('Password reset successfully')
    } catch (err) {
      console.error('Error resetting password:', err)
      alert('Failed to reset password')
    }
  }

  const filteredUsers = users.filter(u => {
    const matchesSearch = u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         u.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = selectedRole === 'ALL' || u.role === selectedRole
    return matchesSearch && matchesRole
  })

  const formatCurrency = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <div className="mt-2 text-sm text-red-700">
              <p>{error}</p>
            </div>
            <div className="mt-4">
              <button
                onClick={fetchUsers}
                className="bg-red-100 px-3 py-2 rounded-md text-sm font-medium text-red-800 hover:bg-red-200"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">User Management</h1>
        <p className="text-gray-600">Manage user accounts and permissions</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-2">
              Search Users
            </label>
            <input
              type="text"
              id="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by username or email..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Role
            </label>
            <select
              id="role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as UserRole | 'ALL')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Roles</option>
              <option value="USER">User</option>
              <option value="MODERATOR">Moderator</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Users ({filteredUsers.length})
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Balance
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Activity
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{u.username}</div>
                      <div className="text-sm text-gray-500">{u.email}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(u.role)}`}>
                      {formatRole(u.role)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      u.isActive 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {u.isActive ? 'Active' : 'Banned'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{formatCurrency(u.balance)}</div>
                    <div className="text-sm text-gray-500">
                      {u.gamesPlayed} games played
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      Last active: {formatDate(u.lastActive)}
                    </div>
                    <div className="text-sm text-gray-500">
                      Deposits: {formatCurrency(u.totalDeposits)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      {hasPermission(user, 'MODERATOR') && (
                        <button
                          onClick={() => {
                            setEditingUser(u)
                            setShowEditModal(true)
                          }}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          Edit
                        </button>
                      )}
                      {hasPermission(user, 'ADMIN') && (
                         <>
                           <button
                             onClick={() => handleViewTransactions(u)}
                             className="text-purple-600 hover:text-purple-900"
                           >
                             Transactions
                           </button>
                           {u.id !== user?.id?.toString() && (
                             <>
                               <button
                                 onClick={() => {
                                   setSelectedUserForPasswordReset(u)
                                   setShowPasswordResetModal(true)
                                 }}
                                 className="text-indigo-600 hover:text-indigo-900"
                               >
                                 Reset Password
                               </button>
                               {u.isActive ? (
                                 <button
                                   onClick={() => handleBanUser(u.id, u.username)}
                                   className="text-orange-600 hover:text-orange-900"
                                 >
                                   Ban
                                 </button>
                               ) : (
                                 <button
                                   onClick={() => handleUnbanUser(u.id, u.username)}
                                   className="text-green-600 hover:text-green-900"
                                 >
                                   Unban
                                 </button>
                               )}
                               <button
                                 onClick={() => handleDeleteUser(u.id)}
                                 className="text-red-600 hover:text-red-900"
                               >
                                 Delete
                               </button>
                             </>
                           )}
                         </>
                       )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      {showEditModal && editingUser && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Edit User: {editingUser.username}
              </h3>
              
              <form onSubmit={(e) => {
                e.preventDefault()
                const formData = new FormData(e.currentTarget)
                const updates = {
                  role: formData.get('role') as UserRole,
                  balance: parseInt(formData.get('balance') as string) * 100 // Convert to cents
                }
                handleUpdateUser(editingUser.id, updates)
              }}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Role
                    </label>
                    <select
                      name="role"
                      defaultValue={editingUser.role}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={!hasPermission(user, 'ADMIN')}
                    >
                      <option value="USER">User</option>
                      <option value="MODERATOR">Moderator</option>
                      {hasPermission(user, 'SUPER_ADMIN') && (
                        <>
                          <option value="ADMIN">Admin</option>
                          <option value="SUPER_ADMIN">Super Admin</option>
                        </>
                      )}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Balance ($)
                    </label>
                    <input
                      type="number"
                      name="balance"
                      step="0.01"
                      defaultValue={(editingUser.balance / 100).toFixed(2)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false)
                      setEditingUser(null)
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Transaction History Modal */}
      {showTransactionModal && selectedUserForTransactions && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-4/5 max-w-4xl shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Transaction History: {selectedUserForTransactions.username}
              </h3>
              
              {transactionLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Balance After</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {transactions.map((transaction) => (
                        <tr key={transaction.id}>
                          <td className="px-4 py-2 text-sm text-gray-900">
                            {new Date(transaction.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900">{transaction.type}</td>
                          <td className={`px-4 py-2 text-sm font-medium ${
                            transaction.amount >= 0 ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {transaction.amount >= 0 ? '+' : ''}{formatCurrency(transaction.amount)}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900">
                            {formatCurrency(transaction.balanceAfter)}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900">{transaction.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {transactions.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No transactions found
                    </div>
                  )}
                </div>
              )}
              
              <div className="flex justify-end mt-6">
                <button
                  onClick={() => {
                    setShowTransactionModal(false)
                    setSelectedUserForTransactions(null)
                    setTransactions([])
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {showPasswordResetModal && selectedUserForPasswordReset && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Reset Password: {selectedUserForPasswordReset.username}
              </h3>
              
              <form onSubmit={(e) => {
                e.preventDefault()
                const formData = new FormData(e.currentTarget)
                const newPassword = formData.get('newPassword') as string
                if (newPassword && newPassword.length >= 6) {
                  handlePasswordReset(newPassword)
                } else {
                  alert('Password must be at least 6 characters long')
                }
              }}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      name="newPassword"
                      required
                      minLength={6}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter new password (min 6 characters)"
                    />
                  </div>
                </div>
                
                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasswordResetModal(false)
                      setSelectedUserForPasswordReset(null)
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
                  >
                    Reset Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
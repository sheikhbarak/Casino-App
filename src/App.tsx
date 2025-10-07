import { Link, NavLink, Outlet, RouterProvider, createBrowserRouter } from 'react-router-dom'
import { useState } from 'react'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import PageTransition from './components/PageTransition'
import Slots from './pages/Slots'
import Dice from './pages/Dice'
import Crash from './pages/Crash'
import Blackjack from './pages/Blackjack'
import Roulette from './pages/Roulette'
import Poker from './pages/Poker'
import Login from './pages/Login'
import Signup from './pages/Signup'
import { AdminRoutes } from './components/AdminRoutes'
import { FloatingChat } from './components/FloatingChat'
import { isAdmin } from './utils/adminUtils'

function Balance() {
  const { user } = useAuth()
  return (
    <div className="flex items-center gap-3">
      {user ? (
        <div className="glass-gold px-5 py-3 rounded-xl hover-lift">
          <div className="text-xs text-black/70 uppercase tracking-wide font-semibold">Balance</div>
          <div className="text-lg font-bold text-black neon-text">${user.balance?.toFixed(2) || '0.00'}</div>
          <div className="text-xs text-black/60 truncate max-w-32">{user.email}</div>
        </div>
      ) : (
        <div className="glass-effect px-4 py-2 rounded-xl">
          <div className="text-sm text-gray-400">👤 Guest</div>
        </div>
      )}
    </div>
  )
}

function MobileMenu({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { user } = useAuth()
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-72 glass-effect p-6 slide-up border-l border-gold/30">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-xl font-bold gradient-text">Menu</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gold transition-colors p-2 rounded-lg hover:bg-gold/10">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <nav className="space-y-3">
          <NavLink 
            to="/slots" 
            onClick={onClose}
            className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
          >
            🎰 Slots
          </NavLink>
          <NavLink 
            to="/dice" 
            onClick={onClose}
            className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
          >
            🎲 Dice
          </NavLink>
          <NavLink 
            to="/crash" 
            onClick={onClose}
            className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
          >
            🚀 Crash
          </NavLink>
          <NavLink 
            to="/blackjack" 
            onClick={onClose}
            className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
          >
            🃏 Blackjack
          </NavLink>
          <NavLink 
            to="/roulette" 
            onClick={onClose}
            className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
          >
            🎯 Roulette
          </NavLink>
          <NavLink 
            to="/poker" 
            onClick={onClose}
            className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
          >
            ♠️ Poker
          </NavLink>
          {user && isAdmin(user) && (
            <NavLink 
              to="/admin" 
              onClick={onClose}
              className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-orange text-black' : 'glass-effect text-purple-300 hover:glass-orange hover:text-black'}`}
            >
              ⚙️ Admin
            </NavLink>
          )}
          <div className="border-t border-gold/30 pt-4 mt-6 space-y-3">
            <NavLink 
              to="/login" 
              onClick={onClose}
              className={({isActive}) => `block px-5 py-4 rounded-xl font-semibold transition-all ${isActive ? 'glass-gold text-black' : 'glass-effect text-gray-300 hover:glass-gold hover:text-black'}`}
            >
              Login
            </NavLink>
            <NavLink 
              to="/signup" 
              onClick={onClose}
              className="block btn-primary text-center"
            >
              Sign Up
            </NavLink>
          </div>
        </nav>
      </div>
    </div>
  )
}

function Layout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { user } = useAuth()

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      {/* Header */}
      <header className="sticky top-0 z-40 glass-effect border-b" style={{ borderColor: 'var(--border-primary)' }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-3 group hover-lift">
              <div className="w-10 h-10 glass-gold rounded-xl flex items-center justify-center pulse-gold">
                <span className="text-2xl">💎</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold gradient-text neon-text" style={{ fontFamily: 'Orbitron, monospace' }}>
                  ROYAL CASINO
                </span>
                <span className="text-xs text-gold uppercase tracking-widest">Premium Gaming</span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-2">
              <NavLink 
                to="/slots" 
                className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                  isActive 
                    ? 'glass-gold text-black pulse-gold shadow-gold' 
                    : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold hover:shadow-gold'
                }`}
              >
                🎰 Slots
              </NavLink>
              <NavLink 
                to="/dice" 
                className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                  isActive 
                    ? 'glass-gold text-black pulse-gold shadow-gold' 
                    : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold hover:shadow-gold'
                }`}
              >
                🎲 Dice
              </NavLink>
              <NavLink 
                to="/crash" 
                className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                  isActive 
                    ? 'glass-gold text-black pulse-gold shadow-gold' 
                    : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold hover:shadow-gold'
                }`}
              >
                🚀 Crash
              </NavLink>
              <NavLink 
                to="/blackjack" 
                className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                  isActive 
                    ? 'glass-gold text-black pulse-gold shadow-gold' 
                    : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold hover:shadow-gold'
                }`}
              >
                🃏 Blackjack
              </NavLink>
              <NavLink 
                to="/roulette" 
                className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                  isActive 
                    ? 'glass-gold text-black pulse-gold shadow-gold' 
                    : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold hover:shadow-gold'
                }`}
              >
                🎯 Roulette
              </NavLink>
              <NavLink 
                to="/poker" 
                className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                  isActive 
                    ? 'glass-gold text-black pulse-gold shadow-gold' 
                    : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold hover:shadow-gold'
                }`}
              >
                ♠️ Poker
              </NavLink>
              {user && isAdmin(user) && (
                <NavLink 
                  to="/admin" 
                  className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                    isActive 
                      ? 'glass-orange text-black pulse-orange shadow-orange' 
                      : 'glass-effect text-purple-300 hover:text-orange hover:glass-orange hover:shadow-orange'
                  }`}
                >
                  ⚙️ Admin
                </NavLink>
              )}
            </nav>

            {/* Right Side */}
            <div className="flex items-center space-x-4">
              <Balance />
              
              {/* Desktop Auth Links */}
              <div className="hidden lg:flex items-center space-x-3">
                <NavLink 
                  to="/login" 
                  className={({isActive}) => `px-5 py-3 rounded-xl font-semibold transition-all duration-300 hover-lift ${
                    isActive 
                      ? 'glass-gold text-black' 
                      : 'glass-effect text-gray-300 hover:text-gold hover:glass-gold'
                  }`}
                >
                  Login
                </NavLink>
                <NavLink 
                  to="/signup" 
                  className="btn-primary hover-lift"
                >
                  Sign Up
                </NavLink>
              </div>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-700 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <MobileMenu isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>

      {/* Footer */}
      <footer className="border-t mt-16" style={{ borderColor: 'var(--border-primary)', background: 'var(--bg-secondary)' }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-400">
            <p>&copy; 2024 Casino Elite. Play responsibly.</p>
          </div>
        </div>
      </footer>

      {/* Floating Chat */}
      <FloatingChat />
    </div>
  )
}

function Home() {
  const games = [
    {
      name: 'Royal Slots',
      path: '/slots',
      icon: '🎰',
      description: 'Premium slot machines with royal jackpots',
      color: 'glass-gold',
      accent: 'text-gold'
    },
    {
      name: 'Diamond Dice',
      path: '/dice',
      icon: '🎲',
      description: 'Luxury dice games with crystal precision',
      color: 'glass-effect',
      accent: 'text-blue-400'
    },
    {
      name: 'Elite Crash',
      path: '/crash',
      icon: '🚀',
      description: 'High-stakes multiplier crash experience',
      color: 'glass-orange',
      accent: 'text-orange'
    },
    {
      name: 'Royal Blackjack',
      path: '/blackjack',
      icon: '🃏',
      description: 'Classic 21 with premium card designs',
      color: 'glass-gold',
      accent: 'text-gold'
    },
    {
      name: 'Diamond Roulette',
      path: '/roulette',
      icon: '🎯',
      description: 'European roulette with luxury wheel',
      color: 'glass-effect',
      accent: 'text-red-400'
    },
    {
      name: 'Elite Poker',
      path: '/poker',
      icon: '♠️',
      description: 'Texas Hold\'em with royal treatment',
      color: 'glass-orange',
      accent: 'text-orange'
    }
  ]

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <div className="text-center space-y-8 fade-in">
        <div className="space-y-4">
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 glass-gold rounded-2xl flex items-center justify-center pulse-gold">
              <span className="text-4xl">👑</span>
            </div>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold gradient-text neon-text" style={{ fontFamily: 'Orbitron, monospace' }}>
            ROYAL CASINO
          </h1>
          <div className="text-lg text-gold uppercase tracking-widest font-semibold">
            Premium Gaming Experience
          </div>
        </div>
        <p className="text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
          Enter the realm of luxury gaming where every spin, roll, and bet is crafted for the elite. 
          Experience unparalleled thrills with our premium casino games, real-time features, 
          and guaranteed fair play in an atmosphere of pure sophistication.
        </p>
        <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
          <Link to="/signup" className="btn-primary text-lg px-10 py-4 hover-lift shimmer">
            🎯 Start Playing
          </Link>
          <Link to="/crash" className="btn-secondary text-lg px-10 py-4 hover-lift">
            🚀 Try Demo
          </Link>
        </div>
      </div>

      {/* Games Grid */}
      <div className="grid md:grid-cols-3 gap-8">
        {games.map((game, index) => (
          <Link
            key={game.path}
            to={game.path}
            className={`${game.color} p-8 text-center group game-card hover-lift transition-all duration-500 slide-up rounded-2xl border border-gold/20`}
            style={{ animationDelay: `${index * 0.2}s` }}
          >
            <div className="w-20 h-20 mx-auto mb-6 rounded-2xl glass-gold flex items-center justify-center text-3xl group-hover:scale-110 group-hover:rotate-12 transition-all duration-500 bounce-gentle pulse-gold">
              {game.icon}
            </div>
            <h3 className={`text-2xl font-bold mb-3 ${game.accent} neon-text transition-all duration-300`} style={{ fontFamily: 'Orbitron, monospace' }}>
              {game.name}
            </h3>
            <p className="text-gray-300 mb-6 group-hover:text-white transition-colors duration-300 leading-relaxed">{game.description}</p>
            <div className="btn-primary w-full group-hover:shadow-gold group-hover:scale-105 transition-all duration-300 shimmer">
              🎮 Play Now
            </div>
          </Link>
        ))}
      </div>

      {/* Features Section */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-16">
        {[
          {
            icon: "M13 10V3L4 14h7v7l9-11h-7z",
            title: "Real-time Gaming",
            description: "Live updates and instant results",
            color: "bg-blue-600"
          },
          {
            icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
            title: "Fair Play", 
            description: "Provably fair algorithms",
            color: "bg-green-600"
          },
          {
            icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
            title: "Secure",
            description: "Bank-level security", 
            color: "bg-purple-600"
          },
          {
            icon: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
            title: "24/7 Support",
            description: "Always here to help",
            color: "bg-orange-600"
          }
        ].map((feature, index) => (
          <div 
            key={feature.title}
            className="text-center space-y-2 slide-up hover-lift transition-all duration-300 group"
            style={{ animationDelay: `${0.5 + index * 0.1}s` }}
          >
            <div className={`w-12 h-12 mx-auto ${feature.color} rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform duration-300 bounce-in`}>
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={feature.icon} />
              </svg>
            </div>
            <h4 className="font-semibold group-hover:text-blue-400 transition-colors duration-200" style={{ color: 'var(--text-primary)' }}>{feature.title}</h4>
            <p className="text-sm text-gray-400 group-hover:text-gray-300 transition-colors duration-200">{feature.description}</p>
          </div>
        ))}
      </div>
    </div>
  )
}



const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'slots', element: <Slots /> },
      { path: 'dice', element: <Dice /> },
      { path: 'crash', element: <Crash /> },
      { path: 'blackjack', element: <Blackjack /> },
      { path: 'roulette', element: <Roulette /> },
      { path: 'poker', element: <Poker /> },
      { path: 'login', element: <Login /> },
      { path: 'signup', element: <Signup /> },
    ],
  },
  {
    path: '/admin/*',
    element: <AdminRoutes />,
  },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}

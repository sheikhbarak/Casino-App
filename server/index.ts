import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import dotenv from 'dotenv'
import { createServer } from 'http'
import authRoutes from './auth'
import gameRoutes from './games'
import adminRoutes from './admin-api'
import leaderboardRoutes from './leaderboard-api'
import { CrashGameServer } from './crash-websocket'
import { ChatServer } from './chat-websocket'
import { LeaderboardServer } from './leaderboard-websocket'
dotenv.config()

const app = express()
const server = createServer(app)

app.use(cors({ origin: 'http://localhost:5173', credentials: true }))
app.use(express.json())
app.use(cookieParser())

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.use('/api/auth', authRoutes)
app.use('/api/games', gameRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/leaderboard', leaderboardRoutes)

// Initialize WebSocket servers
const crashGameServer = new CrashGameServer(server)
const chatServer = new ChatServer(server)
const leaderboardServer = new LeaderboardServer(server)

const port = process.env.PORT || 4000
server.listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`)
  console.log(`WebSocket servers initialized (Crash Game, Chat & Leaderboard)`)
})
-- CreateTable
CREATE TABLE "player_activities" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "sessionId" TEXT NOT NULL,
    "activityType" TEXT NOT NULL,
    "gameType" TEXT,
    "metadata" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "player_activities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "sessionId" TEXT NOT NULL,
    "startTime" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivity" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endTime" DATETIME,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "country" TEXT,
    "totalBets" INTEGER NOT NULL DEFAULT 0,
    "totalWagered" INTEGER NOT NULL DEFAULT 0,
    "totalWon" INTEGER NOT NULL DEFAULT 0,
    "gamesPlayed" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "risk_events" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER,
    "eventType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" TEXT,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedBy" INTEGER,
    "resolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "risk_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "risk_events_resolvedBy_fkey" FOREIGN KEY ("resolvedBy") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "financial_projections" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectionType" TEXT NOT NULL,
    "targetDate" DATETIME NOT NULL,
    "projectedRevenue" REAL NOT NULL,
    "projectedCosts" REAL NOT NULL,
    "projectedProfit" REAL NOT NULL,
    "confidence" REAL NOT NULL,
    "methodology" TEXT NOT NULL,
    "actualRevenue" REAL,
    "actualCosts" REAL,
    "actualProfit" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "user_behavior_patterns" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "patternType" TEXT NOT NULL,
    "patternData" TEXT NOT NULL,
    "confidence" REAL NOT NULL,
    "lastUpdated" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_behavior_patterns_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "player_activities_userId_timestamp_idx" ON "player_activities"("userId", "timestamp");

-- CreateIndex
CREATE INDEX "player_activities_sessionId_idx" ON "player_activities"("sessionId");

-- CreateIndex
CREATE INDEX "player_activities_activityType_timestamp_idx" ON "player_activities"("activityType", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_sessionId_key" ON "user_sessions"("sessionId");

-- CreateIndex
CREATE INDEX "user_sessions_userId_isActive_idx" ON "user_sessions"("userId", "isActive");

-- CreateIndex
CREATE INDEX "user_sessions_isActive_lastActivity_idx" ON "user_sessions"("isActive", "lastActivity");

-- CreateIndex
CREATE INDEX "risk_events_eventType_severity_idx" ON "risk_events"("eventType", "severity");

-- CreateIndex
CREATE INDEX "risk_events_isResolved_createdAt_idx" ON "risk_events"("isResolved", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "financial_projections_projectionType_targetDate_key" ON "financial_projections"("projectionType", "targetDate");

-- CreateIndex
CREATE INDEX "user_behavior_patterns_patternType_confidence_idx" ON "user_behavior_patterns"("patternType", "confidence");

-- CreateIndex
CREATE UNIQUE INDEX "user_behavior_patterns_userId_patternType_key" ON "user_behavior_patterns"("userId", "patternType");

# Database Setup Guide

This document explains how to set up and manage the PostgreSQL database for the Pizza Polling Application.

## Prerequisites

- PostgreSQL 12+ installed and running
- Node.js and npm installed
- Environment variables configured

## Database Schema

The application uses three main tables:

### Polls Table

- `id` (UUID, Primary Key)
- `title` (String, Required)
- `description` (String, Optional)
- `options` (JSON, Required) - Array of poll options with id, text, and icon
- `isActive` (Boolean, Default: true)
- `createdAt` (DateTime, Auto-generated)
- `updatedAt` (DateTime, Auto-updated)

### Votes Table

- `id` (UUID, Primary Key)
- `pollId` (UUID, Foreign Key to polls.id)
- `sessionId` (String, Required) - Unique session identifier
- `optionId` (String, Required) - ID of the selected option
- `votedAt` (DateTime, Auto-generated)
- Unique constraint on (pollId, sessionId) - One vote per session per poll

### Sessions Table

- `id` (String, Primary Key) - Session identifier
- `pollId` (UUID, Foreign Key to polls.id)
- `connectedAt` (DateTime, Auto-generated)
- `lastSeen` (DateTime, Auto-updated) - For tracking active sessions

## Environment Configuration

Update your `.env` file with proper database credentials:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/pizza_polling?schema=public"
```

Replace `username`, `password`, and database details with your actual PostgreSQL configuration.

## Database Setup Commands

### 1. Generate Prisma Client

```bash
npm run db:generate
```

### 2. Run Migrations (Development)

```bash
npm run db:migrate
```

### 3. Seed Database with Sample Data

```bash
npm run db:seed
```

### 4. Initialize Database (Migration + Seeding)

```bash
npm run db:init
```

### 5. Reset Database (Development Only)

```bash
npm run db:migrate:reset
```

### 6. Deploy Migrations (Production)

```bash
npm run db:migrate:deploy
```

## Manual Database Setup

If you prefer to set up the database manually:

1. Create a PostgreSQL database:

```sql
CREATE DATABASE pizza_polling;
```

2. Create a user (optional):

```sql
CREATE USER pizza_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE pizza_polling TO pizza_user;
```

3. Update your `.env` file with the correct credentials.

4. Run the initialization script:

```bash
npm run db:init
```

## Database Service Usage

The application provides a `DatabaseService` class for database operations:

```typescript
import { databaseService } from "./services/database.service";

// Initialize connection
await databaseService.initialize();

// Create a poll
const poll = await databaseService.createPoll({
  title: "Pizza Vote",
  description: "Choose your favorite pizza",
  options: [
    { id: "margherita", text: "Margherita", icon: "🍕" },
    { id: "pepperoni", text: "Pepperoni", icon: "🍕" },
  ],
});

// Cast a vote
await databaseService.castVote({
  pollId: poll.id,
  sessionId: "user-session-123",
  optionId: "margherita",
});

// Get poll with statistics
const pollWithStats = await databaseService.getPollWithStats(poll.id);
```

## Error Handling

The database utilities include comprehensive error handling:

- Connection failures are logged and re-thrown
- Database operations are wrapped in try-catch blocks
- Health checks are available for monitoring
- Graceful shutdown handling for connections

## Development vs Production

### Development

- Detailed query logging enabled
- Database reset functionality available
- Sample data seeding included

### Production

- Error-only logging
- Migration deployment without reset
- No sample data seeding
- Connection pooling optimized

## Troubleshooting

### Connection Issues

1. Verify PostgreSQL is running: `pg_isready`
2. Check database exists: `psql -l`
3. Verify credentials in `.env` file
4. Test connection: `npm run db:generate`

### Migration Issues

1. Check database permissions
2. Verify schema changes in `prisma/schema.prisma`
3. Reset database if needed: `npm run db:migrate:reset`

### Performance Issues

1. Monitor query logs in development
2. Check database indexes
3. Use connection pooling in production
4. Monitor active session cleanup

## Monitoring

The database service provides health check endpoints:

```typescript
// Check database health
const isHealthy = await databaseService.healthCheck();

// Get connection statistics
const stats = await databaseService.getPollWithStats(pollId);
```

For production monitoring, consider:

- Database connection pool metrics
- Query performance monitoring
- Active session tracking
- Error rate monitoring

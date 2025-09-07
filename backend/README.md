# Pizza Polling Backend

Backend server for the Pizza Polling Application - a real-time voting system built with Node.js, Express, Socket.io, and PostgreSQL.

## Features

- RESTful API for poll management
- Real-time WebSocket communication
- PostgreSQL database with Prisma ORM
- Redis for session management
- TypeScript for type safety
- Comprehensive error handling and logging

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL database
- Redis server

### Installation

1. Install dependencies:

```bash
npm install
```

2. Set up environment variables:

```bash
cp .env.example .env
# Edit .env with your database and Redis connection details
```

3. Set up the database:

```bash
npm run db:generate
npm run db:push
```

4. Start the development server:

```bash
npm run dev
```

## Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run test` - Run tests
- `npm run test:watch` - Run tests in watch mode
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema changes to database
- `npm run db:migrate` - Run database migrations
- `npm run db:seed` - Seed database with sample data

## API Endpoints

### Health Check

- `GET /api/health` - Server health status

### Polls (To be implemented)

- `GET /api/polls/:id` - Get poll details
- `POST /api/polls` - Create new poll
- `PUT /api/polls/:id` - Update poll
- `DELETE /api/polls/:id` - Delete poll

### Voting (To be implemented)

- `POST /api/polls/:id/vote` - Submit vote
- `GET /api/polls/:id/results` - Get current results

## WebSocket Events

### Client to Server

- `join-poll` - Join a poll room
- `leave-poll` - Leave a poll room
- `cast-vote` - Submit a vote

### Server to Client

- `poll-update` - Poll data updated
- `vote-cast` - New vote submitted
- `participant-count` - Active participant count
- `connection-status` - Connection status update

## Project Structure

```
src/
├── controllers/     # API route controllers
├── services/        # Business logic services
├── models/          # Data models and types
├── utils/           # Utility functions
├── types/           # TypeScript type definitions
├── scripts/         # Database seeding scripts
└── index.ts         # Application entry point
```

# Design Document

## Overview

The Pizza Polling Application is a full-stack real-time voting system built with modern web technologies. The system consists of three main layers: a React TypeScript frontend, a Node.js backend with WebSocket support, and a PostgreSQL database for persistent storage. The architecture emphasizes real-time communication, scalability, and reliability.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        A[React Frontend]
        B[WebSocket Client]
        C[State Management]
    end

    subgraph "Server Layer"
        D[Express.js API]
        E[WebSocket Server]
        F[Business Logic]
    end

    subgraph "Data Layer"
        G[PostgreSQL Database]
        H[Redis Cache]
    end

    A --> D
    B --> E
    C --> A
    D --> F
    E --> F
    F --> G
    F --> H
```

### Technology Stack

**Frontend:**

- React 18 with TypeScript
- Tailwind CSS for styling
- Socket.io-client for WebSocket communication
- Zustand for state management
- Vite for build tooling

**Backend:**

- Node.js with Express.js
- Socket.io for WebSocket server
- TypeScript for type safety
- Prisma ORM for database operations
- Redis for session storage and caching

**Database:**

- PostgreSQL for persistent data storage
- Redis for real-time session management

## Components and Interfaces

### Frontend Components

#### Core Components (Existing)

- **Card Component**: Displays voting options with icons and buttons
- **ProgressBarType Component**: Shows vote percentages and counts
- **TextContentTitle Component**: Displays poll title and metadata
- **Icons Components**: ThumbsUp, ThumbsDown, and other UI icons

#### New Components (To be implemented)

- **PollContainer**: Main container managing poll state and WebSocket connections
- **VotingCard**: Enhanced Card component with real-time vote handling
- **ConnectionStatus**: Shows real-time connection status
- **ParticipantCounter**: Displays active participant count
- **AdminPanel**: Administrative interface for poll management

### Backend API Endpoints

#### REST API

```typescript
// Poll Management
GET    /api/polls/:id          // Get poll details
POST   /api/polls              // Create new poll (admin)
PUT    /api/polls/:id          // Update poll (admin)
DELETE /api/polls/:id          // Delete poll (admin)

// Voting
POST   /api/polls/:id/vote     // Submit vote
GET    /api/polls/:id/results  // Get current results

// Health & Monitoring
GET    /api/health             // Health check
GET    /api/metrics            // System metrics
```

#### WebSocket Events

```typescript
// Client to Server
interface ClientEvents {
  "join-poll": (pollId: string) => void;
  "leave-poll": (pollId: string) => void;
  "cast-vote": (pollId: string, option: string) => void;
  "request-sync": (pollId: string) => void;
}

// Server to Client
interface ServerEvents {
  "poll-update": (pollData: PollData) => void;
  "vote-cast": (voteData: VoteData) => void;
  "participant-count": (count: number) => void;
  "connection-status": (status: ConnectionStatus) => void;
  error: (error: ErrorData) => void;
}
```

## Data Models

### Database Schema

```sql
-- Polls table
CREATE TABLE polls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  options JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  is_active BOOLEAN DEFAULT true
);

-- Votes table
CREATE TABLE votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID REFERENCES polls(id) ON DELETE CASCADE,
  session_id VARCHAR(255) NOT NULL,
  option_id VARCHAR(100) NOT NULL,
  voted_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(poll_id, session_id)
);

-- Sessions table (for tracking active participants)
CREATE TABLE sessions (
  id VARCHAR(255) PRIMARY KEY,
  poll_id UUID REFERENCES polls(id) ON DELETE CASCADE,
  connected_at TIMESTAMP DEFAULT NOW(),
  last_seen TIMESTAMP DEFAULT NOW()
);
```

### TypeScript Interfaces

```typescript
interface Poll {
  id: string;
  title: string;
  description?: string;
  options: PollOption[];
  totalVotes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface PollOption {
  id: string;
  text: string;
  icon: string;
  votes: number;
  percentage: number;
}

interface Vote {
  id: string;
  pollId: string;
  sessionId: string;
  optionId: string;
  votedAt: Date;
}

interface ConnectionStatus {
  isConnected: boolean;
  participantCount: number;
  lastSync: Date;
}
```

## Error Handling

### Frontend Error Handling

- **Connection Errors**: Automatic reconnection with exponential backoff
- **Vote Submission Errors**: Retry mechanism with user feedback
- **State Synchronization Errors**: Conflict resolution and data refresh
- **UI Error Boundaries**: Graceful degradation for component failures

### Backend Error Handling

- **Database Connection Errors**: Connection pooling with retry logic
- **WebSocket Errors**: Client disconnection handling and cleanup
- **Validation Errors**: Input sanitization and validation middleware
- **Rate Limiting**: Protection against spam voting and DDoS

### Error Response Format

```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: Date;
  };
}
```

## Testing Strategy

### Frontend Testing

- **Unit Tests**: Component testing with React Testing Library
- **Integration Tests**: WebSocket connection and state management
- **E2E Tests**: Full user workflows with Playwright
- **Visual Regression Tests**: Component appearance consistency

### Backend Testing

- **Unit Tests**: Business logic and utility functions
- **Integration Tests**: API endpoints and database operations
- **WebSocket Tests**: Real-time communication scenarios
- **Load Tests**: Concurrent user handling and performance

### Test Data Management

- **Database Seeding**: Consistent test data setup
- **Mock Services**: WebSocket and external service mocking
- **Test Isolation**: Independent test execution environment

## Performance Considerations

### Frontend Optimization

- **Code Splitting**: Lazy loading of admin components
- **State Optimization**: Efficient re-rendering with React.memo
- **WebSocket Throttling**: Debounced updates to prevent UI flooding
- **Caching**: Local storage for offline vote queuing

### Backend Optimization

- **Connection Pooling**: Efficient database connection management
- **Redis Caching**: Frequently accessed poll data caching
- **Rate Limiting**: Protection against excessive requests
- **Horizontal Scaling**: Stateless server design for load balancing

### Database Optimization

- **Indexing**: Optimized queries for vote counting and retrieval
- **Connection Pooling**: Efficient database resource utilization
- **Query Optimization**: Aggregated vote counting with materialized views
- **Backup Strategy**: Regular automated backups with point-in-time recovery

## Security Considerations

### Authentication & Authorization

- **Session Management**: Secure session tokens with Redis storage
- **Admin Authentication**: JWT-based admin access control
- **Rate Limiting**: Per-session vote limiting and API throttling

### Data Protection

- **Input Validation**: Comprehensive input sanitization
- **SQL Injection Prevention**: Parameterized queries with Prisma
- **XSS Protection**: Content Security Policy and input escaping
- **CORS Configuration**: Restricted cross-origin access

### WebSocket Security

- **Origin Validation**: Verified WebSocket connection origins
- **Message Validation**: Structured message format validation
- **Connection Limits**: Maximum connections per IP address
- **Heartbeat Monitoring**: Detection of inactive connections

## Deployment Architecture

### Development Environment

- **Local Development**: Docker Compose with hot reloading
- **Database**: Local PostgreSQL and Redis instances
- **Environment Variables**: Secure configuration management

### Production Environment

- **Container Orchestration**: Docker containers with health checks
- **Load Balancing**: Nginx reverse proxy with SSL termination
- **Database**: Managed PostgreSQL with read replicas
- **Monitoring**: Application metrics and log aggregation
- **Backup**: Automated database backups and disaster recovery

### CI/CD Pipeline

- **Build Process**: Automated testing and building
- **Deployment**: Blue-green deployment strategy
- **Monitoring**: Real-time application health monitoring
- **Rollback**: Automated rollback on deployment failures

# 🍕 Pizza Polling App

A real-time polling application built with React, Node.js, and WebSocket technology. Users can create polls, vote on options, and see live results with real-time synchronization across multiple clients.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Development](#development)
- [Testing](#testing)
- [Deployment](#deployment)
- [API Documentation](#api-documentation)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)

## 🎯 Overview

The Pizza Voting App is a full-stack real-time voting application that demonstrates modern web development practices including:

- **Real-time communication** using WebSocket connections
- **Responsive UI** built with React, TypeScript, and Tailwind CSS
- **RESTful API** with Express.js and TypeScript
- **Database integration** with Prisma ORM and PostgreSQL
- **Comprehensive testing** with integration and load tests
- **Production-ready features** including error handling, monitoring, and deployment automation
- **Multi-environment support** with Docker containerization

### Use Cases

- **Team Decision Making**: Quick polls for team choices (like ordering pizza!)
- **Event Planning**: Voting on venues, dates, or activities
- **Product Feedback**: Gathering user preferences
- **Educational Purposes**: Interactive classroom polling

## ✨ Features

### Core Functionality

- ✅ **Real-time Voting**: Live vote updates across all connected clients
- ✅ **Poll Management**: Create, update, and manage polls
- ✅ **Admin Panel**: Administrative interface for poll management
- ✅ **Participant Tracking**: Live count of active participants
- ✅ **Connection Status**: Visual indicators for connection health

### Advanced Features

- ✅ **Offline Support**: Vote queuing when disconnected
- ✅ **Error Recovery**: Automatic reconnection and error handling
- ✅ **Load Balancing**: Support for multiple concurrent users
- ✅ **Performance Monitoring**: Health checks and metrics
- ✅ **Cross-Device Compatibility**: Works on desktop and mobile

## 🏗️ Architecture

### System Overview

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   Database      │
│   (React)       │◄──►│   (Node.js)     │◄──►│   (SQLite)      │
│                 │    │                 │    │                 │
│ • Components    │    │ • REST API      │    │ • Polls         │
│ • State Mgmt    │    │ • WebSocket     │    │ • Votes         │
│ • Real-time UI  │    │ • Auth & Validation │ • Sessions      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Technology Stack

#### Frontend (`/ui`)

- **React 18** - Modern React with hooks and concurrent features
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first styling
- **Zustand** - Lightweight state management
- **Socket.io Client** - Real-time communication
- **Vite** - Fast build tool and dev server
- **Vitest** - Testing framework

#### Backend (`/backend`)

- **Node.js** - JavaScript runtime
- **Express.js** - Web application framework
- **TypeScript** - Type-safe server development
- **Socket.io** - Real-time bidirectional communication
- **Prisma** - Database ORM and migrations
- **SQLite** - Lightweight database (configurable)
- **Redis** - Session storage and caching (optional)
- **Jest** - Testing framework

### Project Structure

```
pizza-polling-app/
├── ui/                          # Frontend React application
│   ├── src/
│   │   ├── components/          # Reusable UI components
│   │   ├── screens/            # Page-level components
│   │   ├── services/           # API and WebSocket services
│   │   ├── stores/             # State management
│   │   ├── hooks/              # Custom React hooks
│   │   └── __tests__/          # Test files
│   ├── public/                 # Static assets
│   └── package.json
├── backend/                     # Backend Node.js application
│   ├── src/
│   │   ├── routes/             # API route handlers
│   │   ├── services/           # Business logic services
│   │   ├── middleware/         # Express middleware
│   │   ├── utils/              # Utility functions
│   │   └── __tests__/          # Test files
│   ├── prisma/                 # Database schema and migrations
│   └── package.json
├── .kiro/                      # Kiro IDE configuration
└── docs/                       # Documentation
```

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **npm** (v8 or higher)
- **Git** for version control

Optional but recommended:

- **Redis** for session storage (can run without)
- **Docker** for containerized deployment

## 🚀 Quick Start

For a quick setup and test, run:

```bash
# Clone and setup
git clone https://github.com/your-username/pizza-polling-app.git
cd pizza-polling-app

# Install dependencies
cd backend && npm install
cd ../ui && npm install
cd ..

# Setup environment
./scripts/setup-env.sh development

# Initialize database
cd backend
npm run db:generate
npm run db:push
npm run db:seed

# Test the setup
cd ..
node test-setup.js
```

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/pizza-polling-app.git
cd pizza-polling-app
```

### 2. Install Dependencies

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd ../ui
npm install
```

### 3. Environment Configuration

Use the provided setup script to configure your environment:

```bash
# For development
./scripts/setup-env.sh development

# For staging
./scripts/setup-env.sh staging

# For production
./scripts/setup-env.sh production
```

This will create a `.env` file with the appropriate configuration for your environment.

**Manual Configuration** (if needed):

**Frontend** (`ui/.env`):

```env
VITE_API_URL=http://localhost:3001
VITE_WS_URL=http://localhost:3001
```

### 4. Database Setup

Initialize the database:

```bash
cd backend
npm run db:generate
npm run db:push
npm run db:seed
```

## 💻 Development

### Starting the Development Environment

1. **Start the Backend Server**:

   ```bash
   cd backend
   npm run dev
   ```

   Server will start on http://localhost:3001

2. **Start the Frontend Application**:

   ```bash
   cd ui
   npm run dev
   ```

   Application will start on http://localhost:5173

3. **Access the Application**:
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3001
   - Health Check: http://localhost:3001/api/health

### Development Workflow

1. **Make Changes**: Edit files in `ui/src` or `backend/src`
2. **Hot Reload**: Both frontend and backend support hot reloading
3. **Test Changes**: Run tests to ensure functionality
4. **Debug**: Use browser dev tools and server logs

## 🧪 Testing

### Running Tests

#### Frontend Tests

```bash
cd ui

# Run all tests
npm test

# Run specific test suites
npm run test:components      # Component tests
npm run test:integration     # Integration tests
npm run test:e2e            # End-to-end tests
npm run test:load           # Load tests

# Run tests in watch mode
npm run test:watch
```

#### Backend Tests

```bash
cd backend

# Run all tests
npm test

# Run specific test suites
npm run test:integration    # Integration tests
npm run test:api           # API tests

# Run tests in watch mode
npm run test:watch
```

#### Complete Integration Testing

```bash
# Run comprehensive integration tests
node test-integration.js
```

### Test Coverage

The application includes comprehensive test coverage:

- **Unit Tests**: Individual component and function testing
- **Integration Tests**: Component interaction and API integration
- **End-to-End Tests**: Complete user workflow testing
- **Load Tests**: Performance testing with concurrent users
- **API Tests**: Backend endpoint validation

### Test Structure

```
__tests__/
├── unit/                   # Unit tests
├── integration/            # Integration tests
├── e2e/                   # End-to-end tests
├── load/                  # Load and performance tests
└── fixtures/              # Test data and mocks
```

## 🚀 Deployment

### Quick Integration Setup

For rapid development and testing, use the automated integration setup:

```bash
# Complete integration setup (recommended)
./scripts/integration-setup.sh

# This script will:
# 1. Start database services (PostgreSQL, Redis)
# 2. Setup backend (dependencies, migrations, seeding)
# 3. Setup frontend (dependencies, build)
# 4. Start all services
# 5. Run integration tests
# 6. Display access URLs and next steps
```

### Environment Validation

Before deploying to any environment, validate your configuration:

```bash
# Validate development environment
./scripts/validate-environment.sh development

# Validate staging environment
./scripts/validate-environment.sh staging

# Validate production environment
./scripts/validate-environment.sh production
```

### Monitoring Integration

Verify that monitoring and logging are properly integrated:

```bash
# Check monitoring integration
./scripts/verify-monitoring.sh development http://localhost:3001

# For production
./scripts/verify-monitoring.sh production https://your-domain.com
```

### Production Build

#### Frontend Build

```bash
cd ui
npm run build
```

Builds the app for production to the `dist` folder.

#### Backend Build

```bash
cd backend
npm run build
```

Compiles TypeScript to JavaScript in the `dist` folder.

### Deployment Options

The Pizza Voting App supports multiple deployment environments with automated setup scripts and comprehensive monitoring.

#### Quick Start Deployment

1. **Setup Environment**:

   ```bash
   # Setup for development
   ./scripts/setup-deployment-env.sh development

   # Setup for production with build
   ./scripts/setup-deployment-env.sh production --build
   ```

2. **Start Services**:

   ```bash
   # Development
   docker-compose up -d

   # Production
   docker-compose -f docker-compose.prod.yml up -d
   ```

3. **Verify Deployment**:

   ```bash
   # Verify development deployment
   ./scripts/verify-deployment.sh development http://localhost

   # Verify production deployment
   ./scripts/verify-deployment.sh production https://your-domain.com
   ```

#### Environment-Specific Deployment

##### Development Environment

```bash
# Setup development environment
./scripts/setup-deployment-env.sh development

# Start development services
docker-compose up -d

# Run integration tests
./scripts/integration-test.sh

# Access the application
open http://localhost:5173
```

##### Staging Environment

```bash
# Setup staging environment
./scripts/setup-deployment-env.sh staging --build

# Update staging environment variables
cp .env.staging .env

# Deploy to staging
docker-compose -f docker-compose.prod.yml up -d

# Verify staging deployment
./scripts/verify-deployment.sh staging https://staging.your-domain.com
```

##### Production Environment

```bash
# Setup production environment
./scripts/setup-deployment-env.sh production --build

# Update production environment variables
cp .env.production .env

# Deploy to production
docker-compose -f docker-compose.prod.yml up -d

# Verify production deployment
./scripts/verify-deployment.sh production https://your-domain.com
```

#### Docker Deployment Architecture

The application uses a multi-container Docker setup:

- **Frontend**: React app served by Nginx
- **Backend**: Node.js API server
- **Database**: PostgreSQL with persistent storage
- **Cache**: Redis for session management
- **Proxy**: Nginx reverse proxy with SSL termination

```yaml
# docker-compose.prod.yml structure
services:
  nginx: # Reverse proxy & SSL termination
  frontend: # React application
  backend: # Node.js API server
  postgres: # PostgreSQL database
  redis: # Redis cache
```

#### Environment Configuration

Each environment has specific configuration files:

- **Development**: `.env.development` - Local development with SQLite
- **Staging**: `.env.staging` - Staging environment with PostgreSQL
- **Production**: `.env.production` - Production environment with full security

Key environment variables:

```env
# Backend Configuration
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://user:pass@postgres:5432/pizza_poll
REDIS_URL=redis://:password@redis:6379
JWT_SECRET=your-secure-jwt-secret
CORS_ORIGIN=https://your-domain.com

# Frontend Configuration
VITE_API_URL=https://your-domain.com/api
VITE_WS_URL=https://your-domain.com
VITE_APP_VERSION=1.0.0
```

#### SSL Configuration

For production deployments, SSL certificates are required:

```bash
# Generate self-signed certificates for testing
./scripts/setup-deployment-env.sh production

# For production, replace with proper certificates:
# - Place certificate in nginx/ssl/cert.pem
# - Place private key in nginx/ssl/private.key
```

#### Monitoring and Health Checks

The application includes comprehensive monitoring:

- **Health Endpoints**: `/api/health`, `/health`
- **Metrics Endpoint**: `/api/metrics`
- **Container Health Checks**: Built into Docker containers
- **Automated Verification**: `./scripts/verify-deployment.sh`

#### Scaling and Load Balancing

For high-traffic deployments:

1. **Horizontal Scaling**: Run multiple backend instances
2. **Load Balancing**: Use Nginx upstream configuration
3. **Database Scaling**: PostgreSQL read replicas
4. **Cache Scaling**: Redis cluster setup

#### Deployment Scripts

The application includes several deployment automation scripts:

- `./scripts/setup-deployment-env.sh` - Environment setup
- `./scripts/integration-test.sh` - Integration testing
- `./scripts/verify-deployment.sh` - Deployment verification
- `./scripts/deploy.sh` - Automated deployment (if exists)

#### Troubleshooting Deployment

Common deployment issues and solutions:

1. **Container Health Checks Failing**:

   ```bash
   docker logs pizza-poll-backend
   docker logs pizza-poll-frontend
   ```

2. **Database Connection Issues**:

   ```bash
   docker exec pizza-poll-backend npm run db:verify:pizza
   ```

3. **WebSocket Connection Problems**:

   ```bash
   ./scripts/integration-test.sh --backend-url http://localhost:3001
   ```

4. **SSL Certificate Issues**:
   ```bash
   # Check certificate validity
   openssl x509 -in nginx/ssl/cert.pem -text -noout
   ```

## 📚 API Documentation

### REST API Endpoints

#### Health & Monitoring

- `GET /api/health` - Health check
- `GET /api/metrics` - System metrics

#### Poll Management

- `GET /api/polls/:id` - Get poll details
- `POST /api/polls` - Create new poll
- `PUT /api/polls/:id` - Update poll
- `DELETE /api/polls/:id` - Delete poll

#### Voting

- `POST /api/polls/:id/vote` - Submit vote
- `GET /api/polls/:id/results` - Get poll results

### WebSocket Events

#### Client to Server

- `join-poll` - Join a poll room
- `leave-poll` - Leave a poll room
- `cast-vote` - Submit a vote
- `request-sync` - Request data synchronization

#### Server to Client

- `poll-update` - Poll data updated
- `vote-cast` - Vote was submitted
- `participant-count` - Participant count changed
- `connection-status` - Connection status update
- `error` - Error occurred

### Example API Usage

```javascript
// Create a poll
const response = await fetch("/api/polls", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    title: "Favorite Pizza",
    description: "Vote for your favorite pizza type",
    options: [
      { text: "Pepperoni", icon: "🍕" },
      { text: "Margherita", icon: "🧀" },
    ],
  }),
});

// Submit a vote
const voteResponse = await fetch(`/api/polls/${pollId}/vote`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ optionId: "pepperoni" }),
});
```

## 🔧 Troubleshooting

### Common Issues

#### 1. Connection Issues

**Problem**: WebSocket connection fails

```
Error: WebSocket connection failed
```

**Solutions**:

- Check if backend server is running on correct port
- Verify CORS configuration in backend
- Check firewall settings
- Ensure WebSocket support in your environment

```bash
# Check if backend is running
curl http://localhost:3001/api/health

# Check WebSocket connection
# Open browser dev tools and check Network tab for WebSocket connections
```

#### 2. Database Issues

**Problem**: Database connection errors

```
Error: Database connection failed
```

**Solutions**:

- Ensure database file exists and is writable
- Run database migrations
- Check DATABASE_URL environment variable

```bash
cd backend
npm run db:generate
npm run db:push
```

#### 3. Build Issues

**Problem**: Frontend build fails

```
Error: Build failed with errors
```

**Solutions**:

- Clear node_modules and reinstall dependencies
- Check for TypeScript errors
- Verify environment variables

```bash
cd ui
rm -rf node_modules package-lock.json
npm install
npm run build
```

#### 4. Performance Issues

**Problem**: Slow response times or high memory usage

**Solutions**:

- Check system resources
- Monitor database performance
- Review WebSocket connection count
- Check for memory leaks

```bash
# Monitor system resources
top
htop

# Check Node.js memory usage
node --inspect backend/dist/index.js
```

### Debug Mode

Enable debug logging:

**Backend**:

```env
DEBUG=pizza-polling:*
LOG_LEVEL=debug
```

**Frontend**:

```env
VITE_DEBUG=true
```

### Health Checks

Monitor application health:

```bash
# Backend health
curl http://localhost:3001/api/health

# Check metrics
curl http://localhost:3001/api/metrics

# WebSocket connection test
# Use browser dev tools or WebSocket testing tools
```

### Log Analysis

**Backend Logs**:

```bash
# View logs in development
cd backend
npm run dev

# View production logs
pm2 logs pizza-polling-backend
```

**Frontend Logs**:

- Open browser developer tools
- Check Console tab for errors
- Monitor Network tab for failed requests

### Performance Monitoring

Monitor key metrics:

- Response times
- WebSocket connection count
- Memory usage
- Database query performance
- Error rates

### Getting Help

If you encounter issues:

1. **Check the logs** for error messages
2. **Review the troubleshooting section** above
3. **Search existing issues** in the repository
4. **Create a new issue** with:
   - Error message
   - Steps to reproduce
   - Environment details
   - Log output

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup for Contributors

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

### Code Style

- Use TypeScript for type safety
- Follow ESLint configuration
- Write comprehensive tests
- Document new features
- Follow conventional commit messages

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built with modern web technologies
- Inspired by real-time collaboration tools
- Thanks to the open-source community

---

**Happy Polling! 🍕**

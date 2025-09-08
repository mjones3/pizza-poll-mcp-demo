#!/bin/bash

# Pizza Voting App - Integration Setup Script
# This script sets up the complete integration environment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if Docker is running
check_docker() {
    print_status "Checking Docker..."
    if ! docker info > /dev/null 2>&1; then
        print_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    print_success "Docker is running"
}

# Function to start database services
start_database_services() {
    print_status "Starting database services..."
    
    # Start PostgreSQL and Redis
    docker-compose up -d postgres redis
    
    # Wait for services to be ready
    print_status "Waiting for database services to be ready..."
    sleep 10
    
    # Check if PostgreSQL is ready
    local retries=30
    while [ $retries -gt 0 ]; do
        if docker-compose exec -T postgres pg_isready -U postgres > /dev/null 2>&1; then
            print_success "PostgreSQL is ready"
            break
        fi
        retries=$((retries - 1))
        sleep 2
    done
    
    if [ $retries -eq 0 ]; then
        print_error "PostgreSQL failed to start"
        exit 1
    fi
    
    # Check if Redis is ready
    if docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
        print_success "Redis is ready"
    else
        print_warning "Redis may not be ready, but continuing..."
    fi
}

# Function to setup backend
setup_backend() {
    print_status "Setting up backend..."
    
    cd backend
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ]; then
        print_status "Installing backend dependencies..."
        npm install
    fi
    
    # Generate Prisma client
    print_status "Generating Prisma client..."
    npm run db:generate
    
    # Run database migrations
    print_status "Running database migrations..."
    npm run db:push
    
    # Seed the pizza poll
    print_status "Seeding pizza poll..."
    npm run db:seed:pizza
    
    cd ..
    print_success "Backend setup completed"
}

# Function to setup frontend
setup_frontend() {
    print_status "Setting up frontend..."
    
    cd ui
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ]; then
        print_status "Installing frontend dependencies..."
        npm install
    fi
    
    # Build the frontend
    print_status "Building frontend..."
    npm run build
    
    cd ..
    print_success "Frontend setup completed"
}

# Function to start all services
start_services() {
    print_status "Starting all services..."
    
    # Start all services
    docker-compose up -d
    
    # Wait for services to be ready
    print_status "Waiting for all services to be ready..."
    sleep 15
    
    # Check service health
    local services=("backend" "frontend")
    for service in "${services[@]}"; do
        if docker-compose ps "$service" | grep -q "Up"; then
            print_success "$service is running"
        else
            print_warning "$service may not be running properly"
        fi
    done
}

# Function to run integration tests
run_integration_tests() {
    print_status "Running integration tests..."
    
    # Test backend health
    local backend_health=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/api/health)
    if [ "$backend_health" = "200" ]; then
        print_success "Backend health check passed"
    else
        print_error "Backend health check failed (HTTP $backend_health)"
        return 1
    fi
    
    # Test frontend
    local frontend_health=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/)
    if [ "$frontend_health" = "200" ]; then
        print_success "Frontend health check passed"
    else
        print_error "Frontend health check failed (HTTP $frontend_health)"
        return 1
    fi
    
    # Test pizza poll endpoint
    local poll_response=$(curl -s http://localhost:3001/api/polls)
    if echo "$poll_response" | grep -q "pizza-poll-2024"; then
        print_success "Pizza poll endpoint working"
    else
        print_error "Pizza poll endpoint not working"
        return 1
    fi
    
    # Test voting functionality
    local vote_response=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d '{"optionId":"yes"}' \
        http://localhost:3001/api/polls/pizza-poll-2024/vote)
    
    if echo "$vote_response" | grep -q "success"; then
        print_success "Voting functionality working"
    else
        print_error "Voting functionality not working"
        return 1
    fi
    
    return 0
}

# Function to display integration summary
display_summary() {
    print_success "Integration setup completed successfully!"
    echo ""
    print_status "Application URLs:"
    echo "  🌐 Frontend: http://localhost:5173"
    echo "  🔌 Backend API: http://localhost:3001/api"
    echo "  📊 Health Check: http://localhost:3001/api/health"
    echo "  📈 Metrics: http://localhost:3001/api/metrics"
    echo "  🍕 Pizza Poll: http://localhost:5173/pizza-poll"
    echo ""
    print_status "Database Services:"
    echo "  🐘 PostgreSQL: localhost:5432"
    echo "  🔴 Redis: localhost:6379"
    echo ""
    print_status "Useful Commands:"
    echo "  📊 View logs: docker-compose logs -f"
    echo "  🔄 Restart services: docker-compose restart"
    echo "  🛑 Stop services: docker-compose down"
    echo "  📈 Monitor services: docker-compose ps"
    echo ""
    print_warning "Next Steps:"
    echo "  1. Open http://localhost:5173/pizza-poll in your browser"
    echo "  2. Test voting functionality"
    echo "  3. Open multiple browser tabs to test real-time updates"
    echo "  4. Check WebSocket connections in browser dev tools"
    echo "  5. Monitor logs for any issues"
}

# Main function
main() {
    print_status "Starting Pizza Voting App Integration Setup"
    
    # Check prerequisites
    check_docker
    
    # Start database services first
    start_database_services
    
    # Setup backend
    setup_backend
    
    # Setup frontend
    setup_frontend
    
    # Start all services
    start_services
    
    # Run integration tests
    if run_integration_tests; then
        display_summary
    else
        print_error "Integration tests failed. Please check the logs and fix any issues."
        exit 1
    fi
}

# Show usage
if [ "$1" = "--help" ]; then
    echo "Usage: $0 [options]"
    echo ""
    echo "This script sets up the complete Pizza Voting App integration environment."
    echo ""
    echo "Options:"
    echo "  --help    Show this help message"
    echo ""
    echo "What this script does:"
    echo "  1. Checks Docker is running"
    echo "  2. Starts PostgreSQL and Redis services"
    echo "  3. Sets up backend (dependencies, migrations, seeding)"
    echo "  4. Sets up frontend (dependencies, build)"
    echo "  5. Starts all services"
    echo "  6. Runs integration tests"
    echo "  7. Displays summary and next steps"
    exit 0
fi

# Run main function
main "$@"
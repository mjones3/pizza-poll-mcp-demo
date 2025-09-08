#!/bin/bash

# Pizza Voting App - Integration Test Script
# This script tests the integration between frontend and backend services

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BACKEND_URL="http://localhost:3001"
FRONTEND_URL="http://localhost:5173"
TIMEOUT=30

# Function to print colored output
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

# Function to wait for service to be ready
wait_for_service() {
    local url=$1
    local service_name=$2
    local max_attempts=30
    local attempt=1
    
    print_status "Waiting for $service_name to be ready at $url..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s -f "$url" > /dev/null 2>&1; then
            print_success "$service_name is ready"
            return 0
        fi
        
        echo -n "."
        sleep 2
        attempt=$((attempt + 1))
    done
    
    print_error "$service_name failed to start within $((max_attempts * 2)) seconds"
    return 1
}

# Function to test backend API endpoints
test_backend_api() {
    print_status "Testing backend API endpoints..."
    
    # Test health endpoint
    if curl -s -f "$BACKEND_URL/api/health" > /dev/null; then
        print_success "Backend health endpoint working"
    else
        print_error "Backend health endpoint failed"
        return 1
    fi
    
    # Test metrics endpoint
    if curl -s -f "$BACKEND_URL/api/metrics" > /dev/null; then
        print_success "Backend metrics endpoint working"
    else
        print_warning "Backend metrics endpoint not accessible"
    fi
    
    # Test polls endpoint
    local polls_response=$(curl -s "$BACKEND_URL/api/polls")
    if [ $? -eq 0 ]; then
        print_success "Backend polls endpoint working"
        echo "Polls response: $polls_response"
    else
        print_error "Backend polls endpoint failed"
        return 1
    fi
    
    return 0
}

# Function to test WebSocket connection
test_websocket() {
    print_status "Testing WebSocket connection..."
    
    # Create a simple WebSocket test using Node.js
    cat > /tmp/websocket_test.js << 'EOF'
const io = require('socket.io-client');

const socket = io('http://localhost:3001', {
    transports: ['websocket', 'polling']
});

let connected = false;

socket.on('connect', () => {
    console.log('WebSocket connected successfully');
    connected = true;
    socket.disconnect();
    process.exit(0);
});

socket.on('connect_error', (error) => {
    console.error('WebSocket connection failed:', error.message);
    process.exit(1);
});

// Timeout after 10 seconds
setTimeout(() => {
    if (!connected) {
        console.error('WebSocket connection timeout');
        process.exit(1);
    }
}, 10000);
EOF
    
    if command -v node > /dev/null && [ -d "backend/node_modules" ]; then
        cd backend && node /tmp/websocket_test.js
        if [ $? -eq 0 ]; then
            print_success "WebSocket connection working"
        else
            print_error "WebSocket connection failed"
            return 1
        fi
        cd ..
    else
        print_warning "Node.js not available, skipping WebSocket test"
    fi
    
    rm -f /tmp/websocket_test.js
    return 0
}

# Function to test frontend
test_frontend() {
    print_status "Testing frontend application..."
    
    # Test frontend health endpoint
    if curl -s -f "$FRONTEND_URL/health" > /dev/null; then
        print_success "Frontend health endpoint working"
    else
        print_warning "Frontend health endpoint not accessible"
    fi
    
    # Test main application route
    local frontend_response=$(curl -s "$FRONTEND_URL/")
    if [ $? -eq 0 ] && echo "$frontend_response" | grep -q "Pizza"; then
        print_success "Frontend main page accessible"
    else
        print_error "Frontend main page failed"
        return 1
    fi
    
    # Test pizza poll route
    local pizza_poll_response=$(curl -s "$FRONTEND_URL/pizza-poll")
    if [ $? -eq 0 ] && echo "$pizza_poll_response" | grep -q "Pizza"; then
        print_success "Frontend pizza poll route accessible"
    else
        print_error "Frontend pizza poll route failed"
        return 1
    fi
    
    return 0
}

# Function to test database connectivity
test_database() {
    print_status "Testing database connectivity..."
    
    cd backend
    
    # Test database connection using a simple script
    cat > /tmp/db_test.js << 'EOF'
const { PrismaClient } = require('@prisma/client');

async function testDatabase() {
    const prisma = new PrismaClient();
    
    try {
        await prisma.$connect();
        console.log('Database connection successful');
        
        // Test if polls table exists and has data
        const pollCount = await prisma.poll.count();
        console.log(`Found ${pollCount} polls in database`);
        
        await prisma.$disconnect();
        process.exit(0);
    } catch (error) {
        console.error('Database connection failed:', error.message);
        process.exit(1);
    }
}

testDatabase();
EOF
    
    if node /tmp/db_test.js; then
        print_success "Database connectivity working"
    else
        print_error "Database connectivity failed"
        cd ..
        return 1
    fi
    
    cd ..
    rm -f /tmp/db_test.js
    return 0
}

# Function to test end-to-end voting workflow
test_voting_workflow() {
    print_status "Testing end-to-end voting workflow..."
    
    # Get pizza poll data
    local poll_data=$(curl -s "$BACKEND_URL/api/polls")
    if [ $? -ne 0 ]; then
        print_error "Failed to fetch poll data"
        return 1
    fi
    
    # Extract poll ID (assuming it's the first poll)
    local poll_id=$(echo "$poll_data" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    if [ -z "$poll_id" ]; then
        print_error "Could not extract poll ID from response"
        return 1
    fi
    
    print_status "Testing vote submission for poll: $poll_id"
    
    # Submit a test vote
    local vote_response=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d '{"optionId":"yes"}' \
        "$BACKEND_URL/api/polls/$poll_id/vote")
    
    if [ $? -eq 0 ] && echo "$vote_response" | grep -q "success"; then
        print_success "Vote submission working"
    else
        print_error "Vote submission failed"
        echo "Response: $vote_response"
        return 1
    fi
    
    return 0
}

# Function to run all tests
run_all_tests() {
    print_status "Starting integration tests for Pizza Voting App..."
    
    local failed_tests=0
    
    # Wait for services to be ready
    if ! wait_for_service "$BACKEND_URL/api/health" "Backend"; then
        ((failed_tests++))
    fi
    
    if ! wait_for_service "$FRONTEND_URL" "Frontend"; then
        ((failed_tests++))
    fi
    
    # Run individual tests
    if ! test_backend_api; then
        ((failed_tests++))
    fi
    
    if ! test_websocket; then
        ((failed_tests++))
    fi
    
    if ! test_frontend; then
        ((failed_tests++))
    fi
    
    if ! test_database; then
        ((failed_tests++))
    fi
    
    if ! test_voting_workflow; then
        ((failed_tests++))
    fi
    
    # Summary
    echo ""
    if [ $failed_tests -eq 0 ]; then
        print_success "All integration tests passed! 🎉"
        return 0
    else
        print_error "$failed_tests test(s) failed"
        return 1
    fi
}

# Function to show usage
show_usage() {
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  --backend-url URL    Backend URL (default: $BACKEND_URL)"
    echo "  --frontend-url URL   Frontend URL (default: $FRONTEND_URL)"
    echo "  --timeout SECONDS    Timeout for service readiness (default: $TIMEOUT)"
    echo "  --help              Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0"
    echo "  $0 --backend-url http://localhost:3001 --frontend-url http://localhost:5173"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --backend-url)
            BACKEND_URL="$2"
            shift 2
            ;;
        --frontend-url)
            FRONTEND_URL="$2"
            shift 2
            ;;
        --timeout)
            TIMEOUT="$2"
            shift 2
            ;;
        --help)
            show_usage
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            show_usage
            exit 1
            ;;
    esac
done

# Run the tests
run_all_tests
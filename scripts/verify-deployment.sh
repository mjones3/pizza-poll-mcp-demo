#!/bin/bash

# Pizza Voting App - Deployment Verification Script
# This script verifies that the deployment is working correctly

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

# Function to check Docker containers
check_docker_containers() {
    print_status "Checking Docker containers..."
    
    local containers=(
        "pizza-poll-backend"
        "pizza-poll-frontend"
        "pizza-poll-postgres"
        "pizza-poll-redis"
    )
    
    for container in "${containers[@]}"; do
        if docker ps --format "table {{.Names}}" | grep -q "$container"; then
            local status=$(docker inspect --format='{{.State.Health.Status}}' "$container" 2>/dev/null || echo "no-healthcheck")
            if [ "$status" = "healthy" ] || [ "$status" = "no-healthcheck" ]; then
                print_success "$container is running"
            else
                print_warning "$container is running but not healthy (status: $status)"
            fi
        else
            print_error "$container is not running"
            return 1
        fi
    done
    
    return 0
}

# Function to check service endpoints
check_service_endpoints() {
    local base_url=$1
    print_status "Checking service endpoints at $base_url..."
    
    # Check backend health
    if curl -s -f "$base_url/api/health" > /dev/null; then
        print_success "Backend health endpoint accessible"
    else
        print_error "Backend health endpoint not accessible"
        return 1
    fi
    
    # Check frontend
    if curl -s -f "$base_url/" > /dev/null; then
        print_success "Frontend accessible"
    else
        print_error "Frontend not accessible"
        return 1
    fi
    
    # Check pizza poll route
    if curl -s -f "$base_url/pizza-poll" > /dev/null; then
        print_success "Pizza poll route accessible"
    else
        print_error "Pizza poll route not accessible"
        return 1
    fi
    
    return 0
}

# Function to check database connectivity
check_database() {
    print_status "Checking database connectivity..."
    
    if docker exec pizza-poll-backend npm run db:verify:pizza > /dev/null 2>&1; then
        print_success "Database connectivity verified"
    else
        print_error "Database connectivity failed"
        return 1
    fi
    
    return 0
}

# Function to check WebSocket connectivity
check_websocket() {
    local base_url=$1
    print_status "Checking WebSocket connectivity..."
    
    # Create a simple WebSocket test
    cat > /tmp/ws_verify.js << EOF
const io = require('socket.io-client');

const socket = io('$base_url', {
    transports: ['websocket', 'polling']
});

socket.on('connect', () => {
    console.log('WebSocket connected');
    socket.disconnect();
    process.exit(0);
});

socket.on('connect_error', (error) => {
    console.error('WebSocket failed:', error.message);
    process.exit(1);
});

setTimeout(() => {
    console.error('WebSocket timeout');
    process.exit(1);
}, 10000);
EOF
    
    if docker exec pizza-poll-backend node /tmp/ws_verify.js > /dev/null 2>&1; then
        print_success "WebSocket connectivity verified"
    else
        print_error "WebSocket connectivity failed"
        return 1
    fi
    
    rm -f /tmp/ws_verify.js
    return 0
}

# Function to check monitoring endpoints
check_monitoring() {
    local base_url=$1
    print_status "Checking monitoring endpoints..."
    
    # Check metrics endpoint
    if curl -s -f "$base_url/api/metrics" > /dev/null; then
        print_success "Metrics endpoint accessible"
    else
        print_warning "Metrics endpoint not accessible"
    fi
    
    # Check if logs are being generated
    if docker logs pizza-poll-backend --tail 10 | grep -q "Server started"; then
        print_success "Backend logging working"
    else
        print_warning "Backend logging may not be working"
    fi
    
    return 0
}

# Function to perform end-to-end test
perform_e2e_test() {
    local base_url=$1
    print_status "Performing end-to-end test..."
    
    # Get polls
    local polls=$(curl -s "$base_url/api/polls")
    if [ $? -ne 0 ]; then
        print_error "Failed to fetch polls"
        return 1
    fi
    
    # Extract poll ID
    local poll_id=$(echo "$polls" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    if [ -z "$poll_id" ]; then
        print_error "No poll ID found"
        return 1
    fi
    
    # Submit test vote
    local vote_result=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d '{"optionId":"yes"}' \
        "$base_url/api/polls/$poll_id/vote")
    
    if echo "$vote_result" | grep -q "success"; then
        print_success "End-to-end voting test passed"
    else
        print_error "End-to-end voting test failed"
        return 1
    fi
    
    return 0
}

# Function to check SSL configuration (for production)
check_ssl() {
    local base_url=$1
    
    if [[ $base_url == https://* ]]; then
        print_status "Checking SSL configuration..."
        
        if curl -s -f "$base_url" > /dev/null; then
            print_success "SSL configuration working"
        else
            print_error "SSL configuration failed"
            return 1
        fi
    else
        print_status "Skipping SSL check (not HTTPS)"
    fi
    
    return 0
}

# Main verification function
main() {
    local environment=${1:-"development"}
    local base_url=${2:-"http://localhost"}
    
    print_status "Verifying Pizza Voting App deployment ($environment environment)"
    print_status "Base URL: $base_url"
    
    local failed_checks=0
    
    # Check Docker containers
    if ! check_docker_containers; then
        ((failed_checks++))
    fi
    
    # Wait a moment for services to stabilize
    sleep 5
    
    # Check service endpoints
    if ! check_service_endpoints "$base_url"; then
        ((failed_checks++))
    fi
    
    # Check database
    if ! check_database; then
        ((failed_checks++))
    fi
    
    # Check WebSocket
    if ! check_websocket "$base_url"; then
        ((failed_checks++))
    fi
    
    # Check monitoring
    if ! check_monitoring "$base_url"; then
        ((failed_checks++))
    fi
    
    # Check SSL for production
    if ! check_ssl "$base_url"; then
        ((failed_checks++))
    fi
    
    # Perform end-to-end test
    if ! perform_e2e_test "$base_url"; then
        ((failed_checks++))
    fi
    
    # Summary
    echo ""
    if [ $failed_checks -eq 0 ]; then
        print_success "All deployment verification checks passed! 🎉"
        print_status "Your Pizza Voting App is ready to use at: $base_url"
        return 0
    else
        print_error "$failed_checks verification check(s) failed"
        print_error "Please review the errors above and fix the issues"
        return 1
    fi
}

# Show usage
if [ "$1" = "--help" ]; then
    echo "Usage: $0 [environment] [base_url]"
    echo ""
    echo "Arguments:"
    echo "  environment    Deployment environment (development, staging, production)"
    echo "  base_url       Base URL of the deployed application"
    echo ""
    echo "Examples:"
    echo "  $0 development http://localhost"
    echo "  $0 production https://your-domain.com"
    echo "  $0 staging https://staging.your-domain.com"
    exit 0
fi

# Run verification
main "$@"
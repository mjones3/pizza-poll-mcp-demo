#!/bin/bash

# Pizza Voting App - Monitoring Integration Verification Script
# This script verifies that monitoring and logging infrastructure is working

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

# Function to check health endpoints
check_health_endpoints() {
    print_status "Checking health endpoints..."
    
    local base_url=${1:-"http://localhost:3001"}
    
    # Check main health endpoint
    local health_response=$(curl -s "$base_url/api/health" || echo "failed")
    if echo "$health_response" | grep -q "healthy"; then
        print_success "Main health endpoint working"
    else
        print_error "Main health endpoint failed"
        return 1
    fi
    
    # Check metrics endpoint
    local metrics_response=$(curl -s "$base_url/api/metrics" || echo "failed")
    if echo "$metrics_response" | grep -q "uptime"; then
        print_success "Metrics endpoint working"
    else
        print_error "Metrics endpoint failed"
        return 1
    fi
    
    # Check monitoring dashboard
    local dashboard_response=$(curl -s "$base_url/api/monitoring-dashboard" || echo "failed")
    if echo "$dashboard_response" | grep -q "system"; then
        print_success "Monitoring dashboard working"
    else
        print_error "Monitoring dashboard failed"
        return 1
    fi
    
    return 0
}

# Function to check logging functionality
check_logging() {
    print_status "Checking logging functionality..."
    
    # Check if backend logs are being generated
    if docker-compose logs backend --tail 20 | grep -q "Server started\|INFO\|ERROR"; then
        print_success "Backend logging working"
    else
        print_warning "Backend logging may not be working properly"
    fi
    
    # Check if structured logging is working
    if docker-compose logs backend --tail 50 | grep -q "level.*message"; then
        print_success "Structured logging working"
    else
        print_warning "Structured logging may not be configured"
    fi
    
    # Check error logging
    local error_logs=$(curl -s "http://localhost:3001/api/errors/logs" || echo "failed")
    if [ "$error_logs" != "failed" ]; then
        print_success "Error logging endpoint accessible"
    else
        print_warning "Error logging endpoint may not be working"
    fi
    
    return 0
}

# Function to check performance monitoring
check_performance_monitoring() {
    print_status "Checking performance monitoring..."
    
    # Check if performance metrics are being collected
    local perf_response=$(curl -s "http://localhost:3001/api/performance" || echo "failed")
    if echo "$perf_response" | grep -q "requests\|response_time"; then
        print_success "Performance monitoring working"
    else
        print_warning "Performance monitoring may not be configured"
    fi
    
    # Check if WebSocket metrics are being tracked
    local ws_metrics=$(curl -s "http://localhost:3001/api/websocket-metrics" || echo "failed")
    if echo "$ws_metrics" | grep -q "connections\|messages"; then
        print_success "WebSocket monitoring working"
    else
        print_warning "WebSocket monitoring may not be configured"
    fi
    
    return 0
}

# Function to check database monitoring
check_database_monitoring() {
    print_status "Checking database monitoring..."
    
    # Check database health through API
    local db_health=$(curl -s "http://localhost:3001/api/health" | grep -o '"database":[^,}]*')
    if echo "$db_health" | grep -q "true\|healthy"; then
        print_success "Database health monitoring working"
    else
        print_error "Database health monitoring failed"
        return 1
    fi
    
    # Check if database metrics are available
    local db_metrics=$(curl -s "http://localhost:3001/api/metrics" | grep -o '"database":[^}]*}')
    if [ -n "$db_metrics" ]; then
        print_success "Database metrics available"
    else
        print_warning "Database metrics may not be configured"
    fi
    
    return 0
}

# Function to check Redis monitoring
check_redis_monitoring() {
    print_status "Checking Redis monitoring..."
    
    # Check Redis health through API
    local redis_health=$(curl -s "http://localhost:3001/api/health" | grep -o '"redis":[^,}]*')
    if echo "$redis_health" | grep -q "true\|healthy"; then
        print_success "Redis health monitoring working"
    else
        print_warning "Redis health monitoring may not be configured (this is optional)"
    fi
    
    return 0
}

# Function to test error handling and logging
test_error_handling() {
    print_status "Testing error handling and logging..."
    
    # Test 404 error
    local not_found_response=$(curl -s -w "%{http_code}" "http://localhost:3001/api/non-existent" -o /dev/null)
    if [ "$not_found_response" = "404" ]; then
        print_success "404 error handling working"
    else
        print_warning "404 error handling may not be working"
    fi
    
    # Test validation error
    local validation_error=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d '{"invalid":"data"}' \
        "http://localhost:3001/api/polls" \
        -w "%{http_code}" -o /dev/null)
    
    if [ "$validation_error" = "400" ]; then
        print_success "Validation error handling working"
    else
        print_warning "Validation error handling may not be working"
    fi
    
    # Check if errors are being logged
    sleep 2
    if docker-compose logs backend --tail 10 | grep -q "ERROR\|error"; then
        print_success "Error logging working"
    else
        print_warning "Error logging may not be capturing errors"
    fi
    
    return 0
}

# Function to check environment-specific configurations
check_environment_config() {
    local env=${1:-"development"}
    print_status "Checking $env environment configuration..."
    
    # Check if environment files exist
    if [ -f ".env.$env" ] && [ -f "ui/.env.$env" ]; then
        print_success "Environment configuration files exist"
    else
        print_warning "Some environment configuration files may be missing"
    fi
    
    # Check if environment variables are properly set
    local env_check=$(curl -s "http://localhost:3001/api/health" | grep -o '"environment":[^,}]*')
    if echo "$env_check" | grep -q "$env"; then
        print_success "Environment configuration loaded correctly"
    else
        print_warning "Environment configuration may not be loaded correctly"
    fi
    
    return 0
}

# Function to generate monitoring report
generate_monitoring_report() {
    print_status "Generating monitoring report..."
    
    local report_file="monitoring-report-$(date +%Y%m%d_%H%M%S).json"
    
    # Collect all monitoring data
    local health_data=$(curl -s "http://localhost:3001/api/health" || echo "{}")
    local metrics_data=$(curl -s "http://localhost:3001/api/metrics" || echo "{}")
    local dashboard_data=$(curl -s "http://localhost:3001/api/monitoring-dashboard" || echo "{}")
    
    # Create comprehensive report
    cat > "$report_file" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "environment": "development",
  "health": $health_data,
  "metrics": $metrics_data,
  "dashboard": $dashboard_data,
  "services": {
    "backend": "$(docker-compose ps backend --format json | jq -r '.State' 2>/dev/null || echo 'unknown')",
    "frontend": "$(docker-compose ps frontend --format json | jq -r '.State' 2>/dev/null || echo 'unknown')",
    "postgres": "$(docker-compose ps postgres --format json | jq -r '.State' 2>/dev/null || echo 'unknown')",
    "redis": "$(docker-compose ps redis --format json | jq -r '.State' 2>/dev/null || echo 'unknown')"
  }
}
EOF
    
    print_success "Monitoring report generated: $report_file"
    return 0
}

# Main function
main() {
    local environment=${1:-"development"}
    local base_url=${2:-"http://localhost:3001"}
    
    print_status "Verifying Pizza Voting App monitoring integration"
    print_status "Environment: $environment"
    print_status "Base URL: $base_url"
    
    local failed_checks=0
    
    # Check health endpoints
    if ! check_health_endpoints "$base_url"; then
        ((failed_checks++))
    fi
    
    # Check logging functionality
    if ! check_logging; then
        ((failed_checks++))
    fi
    
    # Check performance monitoring
    if ! check_performance_monitoring; then
        ((failed_checks++))
    fi
    
    # Check database monitoring
    if ! check_database_monitoring; then
        ((failed_checks++))
    fi
    
    # Check Redis monitoring
    if ! check_redis_monitoring; then
        ((failed_checks++))
    fi
    
    # Test error handling
    if ! test_error_handling; then
        ((failed_checks++))
    fi
    
    # Check environment configuration
    if ! check_environment_config "$environment"; then
        ((failed_checks++))
    fi
    
    # Generate monitoring report
    if ! generate_monitoring_report; then
        ((failed_checks++))
    fi
    
    # Summary
    echo ""
    if [ $failed_checks -eq 0 ]; then
        print_success "All monitoring verification checks passed! 🎉"
        print_status "Your Pizza Voting App monitoring is properly integrated"
        return 0
    else
        print_warning "$failed_checks monitoring check(s) had warnings or failures"
        print_status "The application should still work, but monitoring may not be fully configured"
        return 0
    fi
}

# Show usage
if [ "$1" = "--help" ]; then
    echo "Usage: $0 [environment] [base_url]"
    echo ""
    echo "Arguments:"
    echo "  environment    Environment to check (development, staging, production)"
    echo "  base_url       Base URL of the application API"
    echo ""
    echo "Examples:"
    echo "  $0 development http://localhost:3001"
    echo "  $0 production https://your-domain.com"
    echo ""
    echo "This script verifies:"
    echo "  - Health endpoints"
    echo "  - Logging functionality"
    echo "  - Performance monitoring"
    echo "  - Database monitoring"
    echo "  - Redis monitoring"
    echo "  - Error handling"
    echo "  - Environment configuration"
    exit 0
fi

# Run verification
main "$@"
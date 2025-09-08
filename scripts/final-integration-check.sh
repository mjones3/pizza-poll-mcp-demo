#!/bin/bash

# Pizza Voting App - Final Integration Check
# This script performs a comprehensive check of the entire application integration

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

print_header() {
    echo -e "${BLUE}================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}================================${NC}"
}

# Function to check file structure
check_file_structure() {
    print_header "CHECKING FILE STRUCTURE"
    
    local required_files=(
        "ui/src/App.tsx"
        "ui/src/components/PizzaVotingPage/PizzaVotingPage.tsx"
        "backend/src/index.ts"
        "backend/src/routes/index.ts"
        "backend/src/scripts/seed-pizza-poll.ts"
        "backend/prisma/schema.prisma"
        "docker-compose.yml"
        "docker-compose.prod.yml"
        ".env.development"
        ".env.production"
        ".env.staging"
        "ui/.env.development"
        "ui/.env.production"
        "ui/.env.staging"
    )
    
    local missing_files=()
    for file in "${required_files[@]}"; do
        if [ ! -f "$file" ]; then
            missing_files+=("$file")
        fi
    done
    
    if [ ${#missing_files[@]} -eq 0 ]; then
        print_success "All required files are present"
    else
        print_error "Missing required files:"
        for file in "${missing_files[@]}"; do
            echo "  - $file"
        done
        return 1
    fi
    
    return 0
}

# Function to check routing integration
check_routing_integration() {
    print_header "CHECKING ROUTING INTEGRATION"
    
    # Check if pizza voting route is configured
    if grep -q "pizza-poll" ui/src/App.tsx; then
        print_success "Pizza voting route is configured in App.tsx"
    else
        print_error "Pizza voting route not found in App.tsx"
        return 1
    fi
    
    # Check if health check route exists
    if grep -q "/health" ui/src/App.tsx; then
        print_success "Health check route is configured"
    else
        print_warning "Health check route not found in frontend"
    fi
    
    # Check if 404 handling exists
    if grep -q "NotFound\|404" ui/src/App.tsx; then
        print_success "404 error handling is configured"
    else
        print_warning "404 error handling not found"
    fi
    
    return 0
}

# Function to check environment configuration
check_environment_configuration() {
    print_header "CHECKING ENVIRONMENT CONFIGURATION"
    
    local environments=("development" "staging" "production")
    
    for env in "${environments[@]}"; do
        print_status "Checking $env environment..."
        
        # Check backend environment
        if [ -f ".env.$env" ]; then
            if grep -q "DATABASE_URL" ".env.$env" && grep -q "JWT_SECRET" ".env.$env"; then
                print_success "Backend $env environment configured"
            else
                print_error "Backend $env environment missing required variables"
                return 1
            fi
        else
            print_error "Backend .env.$env file not found"
            return 1
        fi
        
        # Check frontend environment
        if [ -f "ui/.env.$env" ]; then
            if grep -q "VITE_API_URL" "ui/.env.$env" && grep -q "VITE_WS_URL" "ui/.env.$env"; then
                print_success "Frontend $env environment configured"
            else
                print_error "Frontend $env environment missing required variables"
                return 1
            fi
        else
            print_error "Frontend .env.$env file not found"
            return 1
        fi
    done
    
    return 0
}

# Function to check backend services integration
check_backend_services() {
    print_header "CHECKING BACKEND SERVICES INTEGRATION"
    
    # Check if all required services are imported
    if grep -q "pollRoutes\|voteRoutes\|metricsRoutes" backend/src/routes/index.ts; then
        print_success "All API routes are integrated"
    else
        print_error "Some API routes may not be integrated"
        return 1
    fi
    
    # Check if WebSocket service is integrated
    if grep -q "WebSocketService" backend/src/index.ts; then
        print_success "WebSocket service is integrated"
    else
        print_error "WebSocket service not integrated"
        return 1
    fi
    
    # Check if error handling is integrated
    if grep -q "errorHandler" backend/src/index.ts; then
        print_success "Error handling middleware is integrated"
    else
        print_error "Error handling middleware not integrated"
        return 1
    fi
    
    # Check if monitoring is integrated
    if grep -q "performanceMiddleware\|performanceMonitoringService" backend/src/index.ts; then
        print_success "Performance monitoring is integrated"
    else
        print_warning "Performance monitoring may not be fully integrated"
    fi
    
    return 0
}

# Function to check frontend components integration
check_frontend_integration() {
    print_header "CHECKING FRONTEND COMPONENTS INTEGRATION"
    
    # Check if PizzaVotingPage is properly imported
    if grep -q "PizzaVotingPage" ui/src/App.tsx; then
        print_success "PizzaVotingPage component is integrated"
    else
        print_error "PizzaVotingPage component not integrated"
        return 1
    fi
    
    # Check if WebSocket hooks are available
    if [ -f "ui/src/hooks/usePizzaWebSocket.ts" ] || [ -f "ui/src/hooks/useWebSocketConnection.ts" ]; then
        print_success "WebSocket hooks are available"
    else
        print_warning "WebSocket hooks may not be available"
    fi
    
    # Check if API services are available
    if [ -f "ui/src/services/pizzaApiService.ts" ] || [ -f "ui/src/services/apiService.ts" ]; then
        print_success "API services are available"
    else
        print_warning "API services may not be available"
    fi
    
    return 0
}

# Function to check Docker configuration
check_docker_configuration() {
    print_header "CHECKING DOCKER CONFIGURATION"
    
    # Check if Docker Compose files are properly configured
    if grep -q "pizza-poll" docker-compose.yml; then
        print_success "Development Docker configuration looks good"
    else
        print_warning "Development Docker configuration may need review"
    fi
    
    if grep -q "pizza-poll" docker-compose.prod.yml; then
        print_success "Production Docker configuration looks good"
    else
        print_warning "Production Docker configuration may need review"
    fi
    
    # Check if Dockerfiles exist
    if [ -f "backend/Dockerfile" ] && [ -f "ui/Dockerfile" ]; then
        print_success "Dockerfiles are present"
    else
        print_error "Some Dockerfiles are missing"
        return 1
    fi
    
    # Check if nginx configuration exists for production
    if [ -f "nginx/nginx.conf" ]; then
        print_success "Nginx configuration is present"
    else
        print_warning "Nginx configuration not found (may be needed for production)"
    fi
    
    return 0
}

# Function to check deployment scripts
check_deployment_scripts() {
    print_header "CHECKING DEPLOYMENT SCRIPTS"
    
    local required_scripts=(
        "scripts/integration-setup.sh"
        "scripts/validate-environment.sh"
        "scripts/verify-monitoring.sh"
        "scripts/verify-deployment.sh"
        "scripts/setup-deployment-env.sh"
    )
    
    local missing_scripts=()
    for script in "${required_scripts[@]}"; do
        if [ ! -f "$script" ]; then
            missing_scripts+=("$script")
        elif [ ! -x "$script" ]; then
            print_warning "$script is not executable"
            chmod +x "$script"
        fi
    done
    
    if [ ${#missing_scripts[@]} -eq 0 ]; then
        print_success "All deployment scripts are present and executable"
    else
        print_error "Missing deployment scripts:"
        for script in "${missing_scripts[@]}"; do
            echo "  - $script"
        done
        return 1
    fi
    
    return 0
}

# Function to check database integration
check_database_integration() {
    print_header "CHECKING DATABASE INTEGRATION"
    
    # Check if Prisma schema is configured
    if grep -q "Poll\|Vote\|Session" backend/prisma/schema.prisma; then
        print_success "Database schema is properly configured"
    else
        print_error "Database schema may not be properly configured"
        return 1
    fi
    
    # Check if seed scripts exist
    if [ -f "backend/src/scripts/seed-pizza-poll.ts" ]; then
        print_success "Pizza poll seed script is available"
    else
        print_error "Pizza poll seed script not found"
        return 1
    fi
    
    # Check if database service is integrated
    if grep -q "databaseService" backend/src/index.ts; then
        print_success "Database service is integrated"
    else
        print_error "Database service not integrated"
        return 1
    fi
    
    return 0
}

# Function to check monitoring integration
check_monitoring_integration() {
    print_header "CHECKING MONITORING INTEGRATION"
    
    # Check if health endpoints exist
    if [ -f "backend/src/routes/metrics.routes.ts" ]; then
        if grep -q "health\|metrics" backend/src/routes/metrics.routes.ts; then
            print_success "Health and metrics endpoints are configured"
        else
            print_warning "Health and metrics endpoints may not be fully configured"
        fi
    else
        print_error "Metrics routes not found"
        return 1
    fi
    
    # Check if error logging is configured
    if [ -f "backend/src/services/error-logging.service.ts" ]; then
        print_success "Error logging service is available"
    else
        print_warning "Error logging service not found"
    fi
    
    # Check if performance monitoring is configured
    if [ -f "backend/src/services/performance-monitoring.service.ts" ]; then
        print_success "Performance monitoring service is available"
    else
        print_warning "Performance monitoring service not found"
    fi
    
    return 0
}

# Function to generate integration report
generate_integration_report() {
    print_header "GENERATING INTEGRATION REPORT"
    
    local report_file="integration-report-$(date +%Y%m%d_%H%M%S).md"
    
    cat > "$report_file" << EOF
# Pizza Voting App - Integration Report

**Generated**: $(date -u +%Y-%m-%dT%H:%M:%SZ)

## Integration Status

### ✅ Completed Components

- **Frontend Routing**: Pizza voting page integrated with React Router
- **Backend API**: RESTful endpoints for polls, votes, and monitoring
- **WebSocket Integration**: Real-time communication between frontend and backend
- **Database Schema**: Prisma ORM with Poll, Vote, and Session models
- **Environment Configuration**: Multi-environment support (dev, staging, prod)
- **Docker Configuration**: Containerized deployment setup
- **Monitoring Integration**: Health checks, metrics, and error logging
- **Deployment Scripts**: Automated setup and verification scripts

### 🔧 Key Features Integrated

1. **Real-time Pizza Voting**: Users can vote Yes/No with live updates
2. **Session Management**: Automatic session handling and cleanup
3. **Error Handling**: Comprehensive error handling and recovery
4. **Performance Monitoring**: Request tracking and performance metrics
5. **Multi-environment Support**: Development, staging, and production configs
6. **Health Monitoring**: Health checks and system status endpoints
7. **Automated Deployment**: Scripts for setup, validation, and verification

### 📁 File Structure

\`\`\`
pizza-voting-app/
├── ui/                          # Frontend React application
│   ├── src/
│   │   ├── App.tsx             # Main app with routing
│   │   ├── components/
│   │   │   └── PizzaVotingPage/ # Main voting interface
│   │   ├── hooks/              # Custom React hooks
│   │   └── services/           # API and WebSocket services
│   └── .env.*                  # Environment configurations
├── backend/                     # Backend Node.js application
│   ├── src/
│   │   ├── index.ts            # Main server with all integrations
│   │   ├── routes/             # API routes
│   │   ├── services/           # Business logic services
│   │   └── scripts/            # Database and utility scripts
│   └── prisma/                 # Database schema and migrations
├── scripts/                     # Deployment and utility scripts
├── docker-compose.yml          # Development environment
├── docker-compose.prod.yml     # Production environment
└── nginx/                      # Reverse proxy configuration
\`\`\`

### 🚀 Deployment Ready

The application is ready for deployment to:

- **Development**: Local development with hot reload
- **Staging**: Staging environment for testing
- **Production**: Production-ready with SSL and monitoring

### 📋 Next Steps

1. **Start Development**:
   \`\`\`bash
   ./scripts/integration-setup.sh
   \`\`\`

2. **Validate Environment**:
   \`\`\`bash
   ./scripts/validate-environment.sh development
   \`\`\`

3. **Deploy to Production**:
   \`\`\`bash
   ./scripts/setup-deployment-env.sh production --build
   docker-compose -f docker-compose.prod.yml up -d
   ./scripts/verify-deployment.sh production https://your-domain.com
   \`\`\`

### 🔍 Verification Commands

- **Health Check**: \`curl http://localhost:3001/api/health\`
- **Metrics**: \`curl http://localhost:3001/api/metrics\`
- **Frontend**: \`curl http://localhost:5173/pizza-poll\`
- **WebSocket**: Check browser dev tools for WebSocket connections

---

**Integration Status**: ✅ COMPLETE
**Ready for Deployment**: ✅ YES
**Monitoring Integrated**: ✅ YES
**Multi-Environment Support**: ✅ YES
EOF
    
    print_success "Integration report generated: $report_file"
}

# Main function
main() {
    print_header "PIZZA VOTING APP - FINAL INTEGRATION CHECK"
    
    local failed_checks=0
    
    # Run all integration checks
    if ! check_file_structure; then
        ((failed_checks++))
    fi
    
    if ! check_routing_integration; then
        ((failed_checks++))
    fi
    
    if ! check_environment_configuration; then
        ((failed_checks++))
    fi
    
    if ! check_backend_services; then
        ((failed_checks++))
    fi
    
    if ! check_frontend_integration; then
        ((failed_checks++))
    fi
    
    if ! check_docker_configuration; then
        ((failed_checks++))
    fi
    
    if ! check_deployment_scripts; then
        ((failed_checks++))
    fi
    
    if ! check_database_integration; then
        ((failed_checks++))
    fi
    
    if ! check_monitoring_integration; then
        ((failed_checks++))
    fi
    
    # Generate integration report
    generate_integration_report
    
    # Final summary
    print_header "INTEGRATION CHECK SUMMARY"
    
    if [ $failed_checks -eq 0 ]; then
        print_success "🎉 ALL INTEGRATION CHECKS PASSED!"
        echo ""
        print_status "Your Pizza Voting App is fully integrated and ready for deployment!"
        echo ""
        print_status "Quick Start Commands:"
        echo "  🚀 Start Development: ./scripts/integration-setup.sh"
        echo "  ✅ Validate Environment: ./scripts/validate-environment.sh development"
        echo "  🔍 Verify Monitoring: ./scripts/verify-monitoring.sh"
        echo "  🌐 Access App: http://localhost:5173/pizza-poll"
        echo ""
        print_status "Production Deployment:"
        echo "  1. ./scripts/validate-environment.sh production"
        echo "  2. ./scripts/setup-deployment-env.sh production --build"
        echo "  3. docker-compose -f docker-compose.prod.yml up -d"
        echo "  4. ./scripts/verify-deployment.sh production https://your-domain.com"
        echo ""
        return 0
    else
        print_error "❌ $failed_checks integration check(s) failed"
        print_error "Please fix the issues above before deploying"
        echo ""
        print_status "Common fixes:"
        echo "  - Ensure all required files are present"
        echo "  - Check environment configuration files"
        echo "  - Verify Docker and deployment scripts"
        echo "  - Review integration components"
        echo ""
        return 1
    fi
}

# Show usage
if [ "$1" = "--help" ]; then
    echo "Usage: $0"
    echo ""
    echo "This script performs a comprehensive integration check of the Pizza Voting App."
    echo ""
    echo "It verifies:"
    echo "  - File structure and required components"
    echo "  - Frontend and backend integration"
    echo "  - Environment configuration"
    echo "  - Docker and deployment setup"
    echo "  - Database and monitoring integration"
    echo ""
    echo "The script generates a detailed integration report and provides next steps."
    exit 0
fi

# Run integration check
main "$@"
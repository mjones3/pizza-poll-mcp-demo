#!/bin/bash

# Pizza Voting App - Environment Configuration Validation Script
# This script validates environment configurations for different deployment stages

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

# Function to validate backend environment
validate_backend_env() {
    local env_file=$1
    print_status "Validating backend environment: $env_file"
    
    if [ ! -f "$env_file" ]; then
        print_error "Backend environment file not found: $env_file"
        return 1
    fi
    
    # Source the environment file
    source "$env_file"
    
    # Required variables
    local required_vars=(
        "NODE_ENV"
        "PORT"
        "DATABASE_URL"
        "JWT_SECRET"
        "FRONTEND_URL"
        "CORS_ORIGIN"
    )
    
    local missing_vars=()
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            missing_vars+=("$var")
        fi
    done
    
    if [ ${#missing_vars[@]} -gt 0 ]; then
        print_error "Missing required backend environment variables: ${missing_vars[*]}"
        return 1
    fi
    
    # Validate specific values
    if [[ "$NODE_ENV" != "development" && "$NODE_ENV" != "staging" && "$NODE_ENV" != "production" ]]; then
        print_error "Invalid NODE_ENV: $NODE_ENV (must be development, staging, or production)"
        return 1
    fi
    
    if [[ ! "$DATABASE_URL" =~ ^postgresql:// ]]; then
        print_error "Invalid DATABASE_URL format: must start with postgresql://"
        return 1
    fi
    
    if [ ${#JWT_SECRET} -lt 32 ]; then
        print_warning "JWT_SECRET should be at least 32 characters long for security"
    fi
    
    print_success "Backend environment validation passed"
    return 0
}

# Function to validate frontend environment
validate_frontend_env() {
    local env_file=$1
    print_status "Validating frontend environment: $env_file"
    
    if [ ! -f "$env_file" ]; then
        print_error "Frontend environment file not found: $env_file"
        return 1
    fi
    
    # Read the environment file
    local api_url=$(grep "VITE_API_URL" "$env_file" | cut -d'=' -f2 | tr -d '"')
    local ws_url=$(grep "VITE_WS_URL" "$env_file" | cut -d'=' -f2 | tr -d '"')
    local app_name=$(grep "VITE_APP_NAME" "$env_file" | cut -d'=' -f2 | tr -d '"')
    
    # Required variables
    if [ -z "$api_url" ]; then
        print_error "Missing VITE_API_URL in frontend environment"
        return 1
    fi
    
    if [ -z "$ws_url" ]; then
        print_error "Missing VITE_WS_URL in frontend environment"
        return 1
    fi
    
    # Validate URL formats
    if [[ ! "$api_url" =~ ^https?:// ]]; then
        print_error "Invalid VITE_API_URL format: $api_url"
        return 1
    fi
    
    if [[ ! "$ws_url" =~ ^https?:// ]]; then
        print_error "Invalid VITE_WS_URL format: $ws_url"
        return 1
    fi
    
    print_success "Frontend environment validation passed"
    return 0
}

# Function to validate Docker configuration
validate_docker_config() {
    local env=$1
    print_status "Validating Docker configuration for $env..."
    
    # Check if Docker Compose files exist
    if [ ! -f "docker-compose.yml" ]; then
        print_error "docker-compose.yml not found"
        return 1
    fi
    
    if [ "$env" = "production" ] && [ ! -f "docker-compose.prod.yml" ]; then
        print_error "docker-compose.prod.yml not found for production environment"
        return 1
    fi
    
    # Check if Dockerfiles exist
    if [ ! -f "backend/Dockerfile" ]; then
        print_error "backend/Dockerfile not found"
        return 1
    fi
    
    if [ ! -f "ui/Dockerfile" ]; then
        print_error "ui/Dockerfile not found"
        return 1
    fi
    
    # Check if nginx configuration exists for production
    if [ "$env" = "production" ] && [ ! -f "nginx/nginx.conf" ]; then
        print_error "nginx/nginx.conf not found for production environment"
        return 1
    fi
    
    print_success "Docker configuration validation passed"
    return 0
}

# Function to validate SSL configuration
validate_ssl_config() {
    local env=$1
    print_status "Validating SSL configuration for $env..."
    
    if [ "$env" = "production" ]; then
        if [ ! -d "nginx/ssl" ]; then
            print_warning "nginx/ssl directory not found - SSL certificates may not be configured"
            return 0
        fi
        
        if [ ! -f "nginx/ssl/cert.pem" ] || [ ! -f "nginx/ssl/private.key" ]; then
            print_warning "SSL certificate files not found - you may need to generate or install certificates"
            return 0
        fi
        
        print_success "SSL configuration found"
    else
        print_status "SSL validation skipped for $env environment"
    fi
    
    return 0
}

# Function to validate database configuration
validate_database_config() {
    local env=$1
    print_status "Validating database configuration for $env..."
    
    # Check if Prisma schema exists
    if [ ! -f "backend/prisma/schema.prisma" ]; then
        print_error "Prisma schema not found: backend/prisma/schema.prisma"
        return 1
    fi
    
    # Check if migration files exist
    if [ ! -d "backend/prisma/migrations" ] && [ "$env" = "production" ]; then
        print_warning "No Prisma migrations found - database may not be properly versioned"
    fi
    
    # Check if seed scripts exist
    if [ ! -f "backend/src/scripts/seed-pizza-poll.ts" ]; then
        print_error "Pizza poll seed script not found"
        return 1
    fi
    
    print_success "Database configuration validation passed"
    return 0
}

# Function to validate monitoring configuration
validate_monitoring_config() {
    print_status "Validating monitoring configuration..."
    
    # Check if monitoring routes exist
    if [ ! -f "backend/src/routes/metrics.routes.ts" ]; then
        print_error "Metrics routes not found"
        return 1
    fi
    
    # Check if health check endpoints exist
    if ! grep -q "health" backend/src/routes/metrics.routes.ts; then
        print_error "Health check endpoints not found in metrics routes"
        return 1
    fi
    
    # Check if error logging is configured
    if [ ! -f "backend/src/services/error-logging.service.ts" ]; then
        print_warning "Error logging service not found"
    fi
    
    # Check if performance monitoring is configured
    if [ ! -f "backend/src/services/performance-monitoring.service.ts" ]; then
        print_warning "Performance monitoring service not found"
    fi
    
    print_success "Monitoring configuration validation passed"
    return 0
}

# Function to validate deployment scripts
validate_deployment_scripts() {
    print_status "Validating deployment scripts..."
    
    local required_scripts=(
        "scripts/deploy.sh"
        "scripts/verify-deployment.sh"
        "scripts/setup-deployment-env.sh"
    )
    
    for script in "${required_scripts[@]}"; do
        if [ ! -f "$script" ]; then
            print_error "Required deployment script not found: $script"
            return 1
        fi
        
        if [ ! -x "$script" ]; then
            print_warning "Deployment script not executable: $script"
            chmod +x "$script"
            print_status "Made $script executable"
        fi
    done
    
    print_success "Deployment scripts validation passed"
    return 0
}

# Function to run comprehensive validation
run_comprehensive_validation() {
    local env=$1
    print_status "Running comprehensive validation for $env environment"
    
    local failed_checks=0
    
    # Validate backend environment
    if ! validate_backend_env ".env.$env"; then
        ((failed_checks++))
    fi
    
    # Validate frontend environment
    if ! validate_frontend_env "ui/.env.$env"; then
        ((failed_checks++))
    fi
    
    # Validate Docker configuration
    if ! validate_docker_config "$env"; then
        ((failed_checks++))
    fi
    
    # Validate SSL configuration
    if ! validate_ssl_config "$env"; then
        ((failed_checks++))
    fi
    
    # Validate database configuration
    if ! validate_database_config "$env"; then
        ((failed_checks++))
    fi
    
    # Validate monitoring configuration
    if ! validate_monitoring_config; then
        ((failed_checks++))
    fi
    
    # Validate deployment scripts
    if ! validate_deployment_scripts; then
        ((failed_checks++))
    fi
    
    return $failed_checks
}

# Function to generate validation report
generate_validation_report() {
    local env=$1
    local failed_checks=$2
    
    local report_file="validation-report-$env-$(date +%Y%m%d_%H%M%S).txt"
    
    cat > "$report_file" << EOF
Pizza Voting App - Environment Validation Report
================================================

Environment: $env
Timestamp: $(date -u +%Y-%m-%dT%H:%M:%SZ)
Failed Checks: $failed_checks

Configuration Files Status:
---------------------------
Backend Environment: $([ -f ".env.$env" ] && echo "✅ Found" || echo "❌ Missing")
Frontend Environment: $([ -f "ui/.env.$env" ] && echo "✅ Found" || echo "❌ Missing")
Docker Compose: $([ -f "docker-compose.yml" ] && echo "✅ Found" || echo "❌ Missing")
Production Docker Compose: $([ -f "docker-compose.prod.yml" ] && echo "✅ Found" || echo "❌ Missing")
Nginx Configuration: $([ -f "nginx/nginx.conf" ] && echo "✅ Found" || echo "❌ Missing")

Database Configuration:
----------------------
Prisma Schema: $([ -f "backend/prisma/schema.prisma" ] && echo "✅ Found" || echo "❌ Missing")
Pizza Poll Seed: $([ -f "backend/src/scripts/seed-pizza-poll.ts" ] && echo "✅ Found" || echo "❌ Missing")

Monitoring Configuration:
------------------------
Metrics Routes: $([ -f "backend/src/routes/metrics.routes.ts" ] && echo "✅ Found" || echo "❌ Missing")
Error Logging: $([ -f "backend/src/services/error-logging.service.ts" ] && echo "✅ Found" || echo "❌ Missing")
Performance Monitoring: $([ -f "backend/src/services/performance-monitoring.service.ts" ] && echo "✅ Found" || echo "❌ Missing")

Deployment Scripts:
------------------
Deploy Script: $([ -f "scripts/deploy.sh" ] && echo "✅ Found" || echo "❌ Missing")
Verification Script: $([ -f "scripts/verify-deployment.sh" ] && echo "✅ Found" || echo "❌ Missing")
Setup Script: $([ -f "scripts/setup-deployment-env.sh" ] && echo "✅ Found" || echo "❌ Missing")

SSL Configuration (Production):
------------------------------
SSL Directory: $([ -d "nginx/ssl" ] && echo "✅ Found" || echo "❌ Missing")
SSL Certificate: $([ -f "nginx/ssl/cert.pem" ] && echo "✅ Found" || echo "❌ Missing")
SSL Private Key: $([ -f "nginx/ssl/private.key" ] && echo "✅ Found" || echo "❌ Missing")

Validation Result:
-----------------
$([ $failed_checks -eq 0 ] && echo "✅ All validations passed" || echo "⚠️  $failed_checks validation(s) failed")

EOF
    
    print_success "Validation report generated: $report_file"
}

# Main function
main() {
    local environment=${1:-"development"}
    
    print_status "Pizza Voting App - Environment Configuration Validation"
    print_status "Environment: $environment"
    
    # Validate environment parameter
    if [[ "$environment" != "development" && "$environment" != "staging" && "$environment" != "production" ]]; then
        print_error "Invalid environment: $environment (must be development, staging, or production)"
        exit 1
    fi
    
    # Run comprehensive validation
    local failed_checks=0
    if ! run_comprehensive_validation "$environment"; then
        failed_checks=$?
    fi
    
    # Generate validation report
    generate_validation_report "$environment" "$failed_checks"
    
    # Summary
    echo ""
    if [ $failed_checks -eq 0 ]; then
        print_success "All environment validations passed! 🎉"
        print_status "Your $environment environment is properly configured"
        
        echo ""
        print_status "Next steps for $environment deployment:"
        case $environment in
            "development")
                echo "  1. Run: ./scripts/integration-setup.sh"
                echo "  2. Open: http://localhost:5173/pizza-poll"
                ;;
            "staging")
                echo "  1. Update domain names in .env.staging files"
                echo "  2. Run: ./scripts/deploy.sh --environment staging --domain your-staging-domain.com"
                echo "  3. Run: ./scripts/verify-deployment.sh staging https://your-staging-domain.com"
                ;;
            "production")
                echo "  1. Update domain names in .env.production files"
                echo "  2. Generate proper SSL certificates"
                echo "  3. Run: ./scripts/deploy.sh --environment production --domain your-domain.com"
                echo "  4. Run: ./scripts/verify-deployment.sh production https://your-domain.com"
                ;;
        esac
        
        return 0
    else
        print_error "$failed_checks environment validation(s) failed"
        print_error "Please fix the issues above before deploying to $environment"
        return 1
    fi
}

# Show usage
if [ "$1" = "--help" ]; then
    echo "Usage: $0 [environment]"
    echo ""
    echo "Arguments:"
    echo "  environment    Environment to validate (development, staging, production)"
    echo ""
    echo "Examples:"
    echo "  $0 development"
    echo "  $0 staging"
    echo "  $0 production"
    echo ""
    echo "This script validates:"
    echo "  - Environment configuration files"
    echo "  - Docker configuration"
    echo "  - SSL configuration (for production)"
    echo "  - Database configuration"
    echo "  - Monitoring configuration"
    echo "  - Deployment scripts"
    exit 0
fi

# Run validation
main "$@"
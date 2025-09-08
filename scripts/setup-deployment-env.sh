#!/bin/bash

# Pizza Voting App - Deployment Environment Setup Script
# This script sets up environment configurations for different deployment stages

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

# Function to validate environment
validate_environment() {
    local env=$1
    print_status "Validating $env environment configuration..."
    
    case $env in
        "development")
            if [ ! -f ".env.development" ]; then
                print_error ".env.development file not found"
                return 1
            fi
            ;;
        "staging")
            if [ ! -f ".env.staging" ]; then
                print_error ".env.staging file not found"
                return 1
            fi
            ;;
        "production")
            if [ ! -f ".env.production" ]; then
                print_error ".env.production file not found"
                return 1
            fi
            ;;
        *)
            print_error "Invalid environment: $env"
            return 1
            ;;
    esac
    
    print_success "$env environment configuration validated"
    return 0
}

# Function to setup backend environment
setup_backend_env() {
    local env=$1
    print_status "Setting up backend environment for $env..."
    
    cd backend
    
    # Copy the appropriate environment file
    if [ -f "../.env.$env" ]; then
        cp "../.env.$env" .env
        print_success "Backend .env file configured for $env"
    else
        print_warning "No .env.$env file found, using default .env"
    fi
    
    # Generate Prisma client
    print_status "Generating Prisma client..."
    npm run db:generate
    
    cd ..
}

# Function to setup frontend environment
setup_frontend_env() {
    local env=$1
    print_status "Setting up frontend environment for $env..."
    
    cd ui
    
    # Copy the appropriate environment file
    if [ -f ".env.$env" ]; then
        cp ".env.$env" .env
        print_success "Frontend .env file configured for $env"
    else
        print_warning "No .env.$env file found, using default .env"
    fi
    
    cd ..
}

# Function to build application
build_application() {
    local env=$1
    print_status "Building application for $env environment..."
    
    # Build backend
    print_status "Building backend..."
    cd backend
    npm run build
    cd ..
    
    # Build frontend
    print_status "Building frontend..."
    cd ui
    npm run build
    cd ..
    
    print_success "Application built successfully for $env"
}

# Function to run health checks
run_health_checks() {
    print_status "Running health checks..."
    
    # Check if backend build exists
    if [ ! -d "backend/dist" ]; then
        print_error "Backend build not found"
        return 1
    fi
    
    # Check if frontend build exists
    if [ ! -d "ui/dist" ]; then
        print_error "Frontend build not found"
        return 1
    fi
    
    # Check if required files exist
    local required_files=(
        "docker-compose.yml"
        "docker-compose.prod.yml"
        "nginx/nginx.conf"
        "backend/Dockerfile"
        "ui/Dockerfile"
    )
    
    for file in "${required_files[@]}"; do
        if [ ! -f "$file" ]; then
            print_error "Required file not found: $file"
            return 1
        fi
    done
    
    print_success "All health checks passed"
    return 0
}

# Function to setup SSL certificates (for production)
setup_ssl() {
    print_status "Setting up SSL certificates..."
    
    if [ ! -d "nginx/ssl" ]; then
        mkdir -p nginx/ssl
    fi
    
    if [ ! -f "nginx/ssl/cert.pem" ] || [ ! -f "nginx/ssl/private.key" ]; then
        print_warning "SSL certificates not found. Generating self-signed certificates for testing..."
        
        # Generate self-signed certificate for testing
        openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
            -keyout nginx/ssl/private.key \
            -out nginx/ssl/cert.pem \
            -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"
        
        print_warning "Self-signed certificates generated. Replace with proper certificates for production!"
    else
        print_success "SSL certificates found"
    fi
}

# Function to verify monitoring integration
verify_monitoring() {
    print_status "Verifying monitoring integration..."
    
    # Check if monitoring endpoints exist in backend
    if grep -q "metrics" backend/src/routes/index.ts; then
        print_success "Metrics endpoints found in backend"
    else
        print_warning "Metrics endpoints not found in backend"
    fi
    
    # Check if health check endpoints exist
    if grep -q "health" backend/src/routes/index.ts; then
        print_success "Health check endpoints found in backend"
    else
        print_warning "Health check endpoints not found in backend"
    fi
    
    # Check nginx monitoring configuration
    if grep -q "monitoring" nginx/nginx.conf; then
        print_success "Monitoring configuration found in nginx"
    else
        print_warning "Monitoring configuration not found in nginx"
    fi
}

# Main function
main() {
    local environment=${1:-"development"}
    
    print_status "Setting up Pizza Voting App deployment for $environment environment"
    
    # Validate environment
    if ! validate_environment "$environment"; then
        exit 1
    fi
    
    # Setup environments
    setup_backend_env "$environment"
    setup_frontend_env "$environment"
    
    # Build application
    if [ "$2" = "--build" ]; then
        build_application "$environment"
    fi
    
    # Setup SSL for production
    if [ "$environment" = "production" ]; then
        setup_ssl
    fi
    
    # Run health checks
    if ! run_health_checks; then
        print_error "Health checks failed"
        exit 1
    fi
    
    # Verify monitoring integration
    verify_monitoring
    
    print_success "Deployment setup completed for $environment environment"
    
    # Print next steps
    echo ""
    print_status "Next steps:"
    echo "1. Review and update environment-specific configurations"
    echo "2. For production: Replace self-signed SSL certificates with proper ones"
    echo "3. Update domain names in .env.production and .env.staging"
    echo "4. Run: docker-compose up -d (for development)"
    echo "5. Run: docker-compose -f docker-compose.prod.yml up -d (for production)"
}

# Show usage if no arguments provided
if [ $# -eq 0 ]; then
    echo "Usage: $0 <environment> [--build]"
    echo "Environments: development, staging, production"
    echo "Options:"
    echo "  --build    Build the application after setup"
    echo ""
    echo "Examples:"
    echo "  $0 development"
    echo "  $0 production --build"
    exit 1
fi

# Run main function
main "$@"
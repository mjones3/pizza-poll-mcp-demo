#!/bin/bash

# Production Deployment Script for Pizza Polling App
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "${BLUE}[DEPLOY]${NC} $1"
}

# Default values
ENVIRONMENT="production"
DOMAIN=""
SKIP_SSL=false
SKIP_BACKUP=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -e|--environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        -d|--domain)
            DOMAIN="$2"
            shift 2
            ;;
        --skip-ssl)
            SKIP_SSL=true
            shift
            ;;
        --skip-backup)
            SKIP_BACKUP=true
            shift
            ;;
        -h|--help)
            echo "Usage: $0 [OPTIONS]"
            echo "Options:"
            echo "  -e, --environment ENV    Environment to deploy (production|staging) [default: production]"
            echo "  -d, --domain DOMAIN      Domain name for SSL certificate"
            echo "  --skip-ssl              Skip SSL certificate generation"
            echo "  --skip-backup           Skip database backup"
            echo "  -h, --help              Show this help message"
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            exit 1
            ;;
    esac
done

print_header "Starting Pizza Polling App Deployment"
print_status "Environment: $ENVIRONMENT"

# Validate environment
if [[ "$ENVIRONMENT" != "production" && "$ENVIRONMENT" != "staging" ]]; then
    print_error "Invalid environment: $ENVIRONMENT. Must be 'production' or 'staging'"
    exit 1
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null; then
    print_error "Docker Compose is not installed. Please install it and try again."
    exit 1
fi

# Setup environment
print_status "Setting up environment configuration..."
./scripts/setup-env.sh "$ENVIRONMENT"

# Generate SSL certificates if domain is provided and not skipped
if [ -n "$DOMAIN" ] && [ "$SKIP_SSL" = false ]; then
    print_status "Generating SSL certificates for $DOMAIN..."
    if [ "$ENVIRONMENT" = "staging" ]; then
        ./scripts/generate-ssl.sh "$DOMAIN" staging
    else
        ./scripts/generate-ssl.sh "$DOMAIN"
    fi
elif [ "$SKIP_SSL" = false ]; then
    print_warning "No domain specified, generating self-signed certificate for localhost..."
    ./scripts/generate-ssl.sh localhost
fi

# Create backup if not skipped
if [ "$SKIP_BACKUP" = false ] && [ -f ".env" ]; then
    print_status "Creating database backup..."
    if docker-compose -f docker-compose.prod.yml ps postgres | grep -q "Up"; then
        BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
        docker-compose -f docker-compose.prod.yml exec -T postgres pg_dump -U postgres pizza_poll > "$BACKUP_FILE"
        print_status "Backup created: $BACKUP_FILE"
    else
        print_warning "Database not running, skipping backup"
    fi
fi

# Build and deploy
print_status "Building Docker images..."
docker-compose -f docker-compose.prod.yml build --no-cache

print_status "Starting services..."
docker-compose -f docker-compose.prod.yml up -d

# Wait for services to be healthy
print_status "Waiting for services to be healthy..."
sleep 10

# Check service health
print_status "Checking service health..."
services=("postgres" "redis" "backend" "frontend" "nginx")
for service in "${services[@]}"; do
    if docker-compose -f docker-compose.prod.yml ps "$service" | grep -q "Up"; then
        print_status "✅ $service is running"
    else
        print_error "❌ $service is not running"
        docker-compose -f docker-compose.prod.yml logs "$service"
        exit 1
    fi
done

# Run database migrations
print_status "Running database migrations..."
docker-compose -f docker-compose.prod.yml exec -T backend npm run db:migrate:deploy

# Run production seeding
print_status "Running production database seeding..."
docker-compose -f docker-compose.prod.yml exec -T backend npm run db:seed:prod

# Test endpoints
print_status "Testing application endpoints..."
sleep 5

# Test health endpoint
if curl -f -s http://localhost/health > /dev/null; then
    print_status "✅ Health endpoint is responding"
else
    print_warning "⚠️ Health endpoint is not responding"
fi

# Test API endpoint
if curl -f -s http://localhost/api/health > /dev/null; then
    print_status "✅ API endpoint is responding"
else
    print_warning "⚠️ API endpoint is not responding"
fi

# Display deployment information
print_header "Deployment completed successfully!"
echo ""
print_status "Application URLs:"
if [ -n "$DOMAIN" ]; then
    echo "  🌐 Frontend: https://$DOMAIN"
    echo "  🔌 API: https://$DOMAIN/api"
    echo "  📡 WebSocket: wss://$DOMAIN/socket.io"
else
    echo "  🌐 Frontend: https://localhost"
    echo "  🔌 API: https://localhost/api"
    echo "  📡 WebSocket: wss://localhost/socket.io"
fi

echo ""
print_status "Useful commands:"
echo "  📊 View logs: docker-compose -f docker-compose.prod.yml logs -f"
echo "  🔄 Restart: docker-compose -f docker-compose.prod.yml restart"
echo "  🛑 Stop: docker-compose -f docker-compose.prod.yml down"
echo "  📈 Monitor: docker-compose -f docker-compose.prod.yml ps"

echo ""
print_warning "Post-deployment checklist:"
echo "  1. Verify all services are running correctly"
echo "  2. Test voting functionality"
echo "  3. Check WebSocket connections"
echo "  4. Monitor logs for any errors"
echo "  5. Set up monitoring and alerting"
echo "  6. Configure backup schedules"

if [ "$ENVIRONMENT" = "production" ]; then
    echo ""
    print_warning "Production-specific tasks:"
    echo "  1. Update DNS records to point to this server"
    echo "  2. Configure firewall rules (ports 80, 443)"
    echo "  3. Set up log rotation"
    echo "  4. Configure monitoring alerts"
    echo "  5. Test disaster recovery procedures"
fi
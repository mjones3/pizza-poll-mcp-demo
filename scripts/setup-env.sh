#!/bin/bash

# Environment Setup Script for Pizza Polling App
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if environment is specified
if [ -z "$1" ]; then
    print_error "Environment not specified. Usage: ./setup-env.sh [production|staging|development]"
    exit 1
fi

ENVIRONMENT=$1
ENV_FILE=".env.${ENVIRONMENT}"

print_status "Setting up environment: ${ENVIRONMENT}"

# Check if environment file exists
if [ ! -f "$ENV_FILE" ]; then
    print_error "Environment file ${ENV_FILE} not found!"
    exit 1
fi

# Copy environment file to .env
cp "$ENV_FILE" .env
print_status "Copied ${ENV_FILE} to .env"

# Validate required environment variables
print_status "Validating environment variables..."

required_vars=(
    "NODE_ENV"
    "POSTGRES_DB"
    "POSTGRES_USER"
    "POSTGRES_PASSWORD"
    "REDIS_PASSWORD"
    "JWT_SECRET"
)

missing_vars=()

for var in "${required_vars[@]}"; do
    if ! grep -q "^${var}=" .env; then
        missing_vars+=("$var")
    fi
done

if [ ${#missing_vars[@]} -ne 0 ]; then
    print_error "Missing required environment variables:"
    for var in "${missing_vars[@]}"; do
        echo "  - $var"
    done
    exit 1
fi

print_status "Environment validation passed"

# Generate secrets if they contain placeholder values
if grep -q "your_secure_postgres_password_here" .env; then
    print_warning "Generating secure PostgreSQL password..."
    NEW_POSTGRES_PASSWORD=$(openssl rand -base64 32)
    sed -i.bak "s/your_secure_postgres_password_here/${NEW_POSTGRES_PASSWORD}/g" .env
fi

if grep -q "your_secure_redis_password_here" .env; then
    print_warning "Generating secure Redis password..."
    NEW_REDIS_PASSWORD=$(openssl rand -base64 32)
    sed -i.bak "s/your_secure_redis_password_here/${NEW_REDIS_PASSWORD}/g" .env
fi

if grep -q "your_very_secure_jwt_secret_key_here_minimum_32_characters" .env; then
    print_warning "Generating secure JWT secret..."
    NEW_JWT_SECRET=$(openssl rand -base64 48)
    sed -i.bak "s/your_very_secure_jwt_secret_key_here_minimum_32_characters/${NEW_JWT_SECRET}/g" .env
fi

# Create necessary directories
print_status "Creating necessary directories..."
mkdir -p nginx/conf.d
mkdir -p nginx/ssl
mkdir -p logs

# Set appropriate permissions
chmod 600 .env
print_status "Set secure permissions on .env file"

print_status "Environment setup completed successfully!"
print_warning "Please review the .env file and update any domain-specific configurations"

if [ "$ENVIRONMENT" = "production" ]; then
    print_warning "For production deployment:"
    echo "  1. Update CORS_ORIGIN with your actual domain"
    echo "  2. Place SSL certificates in nginx/ssl/ directory"
    echo "  3. Review and update nginx configuration"
    echo "  4. Ensure firewall rules are properly configured"
fi
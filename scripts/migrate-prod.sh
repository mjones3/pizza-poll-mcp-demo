#!/bin/bash

# Production Database Migration Script
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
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

# Check if we're in the backend directory
if [ ! -f "package.json" ] || [ ! -d "prisma" ]; then
    print_error "This script must be run from the backend directory"
    exit 1
fi

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
    print_error "DATABASE_URL environment variable is not set"
    exit 1
fi

print_status "Starting production database migration..."

# Create backup before migration
print_status "Creating database backup..."
BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
pg_dump "$DATABASE_URL" > "$BACKUP_FILE"
print_status "Backup created: $BACKUP_FILE"

# Run Prisma migrations
print_status "Running Prisma migrations..."
npx prisma migrate deploy

# Generate Prisma client
print_status "Generating Prisma client..."
npx prisma generate

# Verify database schema
print_status "Verifying database schema..."
npx prisma db pull --print

# Run database seeding for production
print_status "Running production database seeding..."
npm run seed:prod

print_status "Production database migration completed successfully!"
print_warning "Backup file created: $BACKUP_FILE"
print_warning "Please store this backup in a secure location"
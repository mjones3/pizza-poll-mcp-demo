#!/bin/bash

# SSL Certificate Generation Script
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

# Check if domain is provided
if [ -z "$1" ]; then
    print_error "Domain not specified. Usage: ./generate-ssl.sh <domain> [staging]"
    print_warning "For self-signed certificate: ./generate-ssl.sh localhost"
    print_warning "For Let's Encrypt staging: ./generate-ssl.sh example.com staging"
    print_warning "For Let's Encrypt production: ./generate-ssl.sh example.com"
    exit 1
fi

DOMAIN=$1
STAGING=${2:-""}
SSL_DIR="nginx/ssl"

# Create SSL directory
mkdir -p "$SSL_DIR"

if [ "$DOMAIN" = "localhost" ] || [ "$DOMAIN" = "127.0.0.1" ]; then
    # Generate self-signed certificate for local development
    print_status "Generating self-signed SSL certificate for $DOMAIN..."
    
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout "$SSL_DIR/private.key" \
        -out "$SSL_DIR/cert.pem" \
        -subj "/C=US/ST=State/L=City/O=Organization/CN=$DOMAIN"
    
    print_status "Self-signed certificate generated successfully!"
    print_warning "This certificate is for development only and will show security warnings in browsers"

else
    # Use Let's Encrypt for production domains
    print_status "Setting up Let's Encrypt certificate for $DOMAIN..."
    
    # Check if certbot is installed
    if ! command -v certbot &> /dev/null; then
        print_error "Certbot is not installed. Please install it first:"
        echo "  Ubuntu/Debian: sudo apt-get install certbot python3-certbot-nginx"
        echo "  CentOS/RHEL: sudo yum install certbot python3-certbot-nginx"
        echo "  macOS: brew install certbot"
        exit 1
    fi

    # Determine if staging or production
    if [ "$STAGING" = "staging" ]; then
        CERTBOT_ARGS="--staging"
        print_warning "Using Let's Encrypt staging environment"
    else
        CERTBOT_ARGS=""
        print_status "Using Let's Encrypt production environment"
    fi

    # Generate certificate
    certbot certonly --standalone \
        --non-interactive \
        --agree-tos \
        --email admin@$DOMAIN \
        -d $DOMAIN \
        $CERTBOT_ARGS

    # Copy certificates to nginx directory
    cp "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" "$SSL_DIR/cert.pem"
    cp "/etc/letsencrypt/live/$DOMAIN/privkey.pem" "$SSL_DIR/private.key"

    print_status "Let's Encrypt certificate generated successfully!"
    
    # Set up auto-renewal
    print_status "Setting up certificate auto-renewal..."
    (crontab -l 2>/dev/null; echo "0 12 * * * /usr/bin/certbot renew --quiet --post-hook 'docker-compose -f docker-compose.prod.yml restart nginx'") | crontab -
    
    print_status "Auto-renewal configured (runs daily at 12:00 PM)"
fi

# Set appropriate permissions
chmod 600 "$SSL_DIR/private.key"
chmod 644 "$SSL_DIR/cert.pem"

print_status "SSL certificate setup completed!"
print_status "Certificate files:"
echo "  - Certificate: $SSL_DIR/cert.pem"
echo "  - Private Key: $SSL_DIR/private.key"

# Verify certificate
print_status "Certificate information:"
openssl x509 -in "$SSL_DIR/cert.pem" -text -noout | grep -E "(Subject:|Issuer:|Not Before:|Not After:)"
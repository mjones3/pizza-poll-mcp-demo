# Pizza Polling App - Production Deployment Guide

This guide covers the complete production deployment setup for the Pizza Polling Application, including Docker containerization, SSL configuration, and reverse proxy setup.

## Prerequisites

- Docker and Docker Compose installed
- Domain name (for SSL certificates)
- Server with at least 2GB RAM and 20GB storage
- Ports 80 and 443 open for web traffic

## Quick Start

1. **Clone and setup environment:**

   ```bash
   git clone <repository-url>
   cd pizza-polling-app
   chmod +x scripts/*.sh
   ```

2. **Deploy with custom domain:**

   ```bash
   ./scripts/deploy.sh --environment production --domain your-domain.com
   ```

3. **Deploy for local testing:**
   ```bash
   ./scripts/deploy.sh --environment staging
   ```

## Deployment Components

### Docker Containers

- **Frontend**: Nginx-served React application
- **Backend**: Node.js API with WebSocket support
- **Database**: PostgreSQL with persistent storage
- **Cache**: Redis for session management
- **Reverse Proxy**: Nginx with SSL termination

### Environment Configuration

The deployment supports multiple environments:

- **Production** (`.env.production`): Full security, SSL required
- **Staging** (`.env.staging`): Testing environment with relaxed settings

### SSL Certificate Options

1. **Let's Encrypt** (recommended for production):

   ```bash
   ./scripts/generate-ssl.sh your-domain.com
   ```

2. **Let's Encrypt Staging** (for testing):

   ```bash
   ./scripts/generate-ssl.sh your-domain.com staging
   ```

3. **Self-signed** (for local development):
   ```bash
   ./scripts/generate-ssl.sh localhost
   ```

## Manual Deployment Steps

### 1. Environment Setup

```bash
# Setup environment variables
./scripts/setup-env.sh production

# Edit .env file with your specific values
nano .env
```

Required environment variables:

- `POSTGRES_PASSWORD`: Secure database password
- `REDIS_PASSWORD`: Secure Redis password
- `JWT_SECRET`: Secure JWT signing key
- `CORS_ORIGIN`: Your domain URL

### 2. SSL Certificate Generation

```bash
# For production with Let's Encrypt
./scripts/generate-ssl.sh your-domain.com

# Certificates will be placed in nginx/ssl/
```

### 3. Database Migration

```bash
# Build and start services
docker-compose -f docker-compose.prod.yml up -d

# Run migrations
docker-compose -f docker-compose.prod.yml exec backend npm run db:migrate:deploy

# Seed production data
docker-compose -f docker-compose.prod.yml exec backend npm run db:seed:prod
```

### 4. Service Verification

```bash
# Check all services are running
docker-compose -f docker-compose.prod.yml ps

# Test endpoints
curl https://your-domain.com/health
curl https://your-domain.com/api/health
```

## Configuration Files

### Docker Compose (`docker-compose.prod.yml`)

Production-ready configuration with:

- Health checks for all services
- Persistent volumes for data
- Network isolation
- Resource limits
- Restart policies

### Nginx Configuration (`nginx/nginx.conf`)

- SSL termination with modern TLS settings
- HTTP to HTTPS redirect
- WebSocket proxy support
- Security headers
- Rate limiting
- Gzip compression

### Security Configuration (`nginx/conf.d/security.conf`)

- Content Security Policy
- XSS protection
- Clickjacking prevention
- File access restrictions
- Attack pattern blocking

## Monitoring and Maintenance

### Health Checks

- **Application**: `https://your-domain.com/health`
- **API**: `https://your-domain.com/api/health`
- **Detailed**: `https://your-domain.com/health/detailed`

### Log Management

```bash
# View all logs
docker-compose -f docker-compose.prod.yml logs -f

# View specific service logs
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f nginx
```

### Database Backup

```bash
# Manual backup
docker-compose -f docker-compose.prod.yml exec postgres pg_dump -U postgres pizza_poll > backup.sql

# Automated backup (runs during deployment)
./scripts/deploy.sh --environment production
```

### SSL Certificate Renewal

Let's Encrypt certificates auto-renew via cron job:

```bash
# Check renewal status
certbot certificates

# Manual renewal
certbot renew --dry-run
```

## Scaling and Performance

### Horizontal Scaling

To scale the application:

1. **Backend scaling**:

   ```bash
   docker-compose -f docker-compose.prod.yml up -d --scale backend=3
   ```

2. **Load balancer configuration**:
   Update nginx upstream configuration to include multiple backend instances.

### Performance Optimization

- **Database**: Connection pooling, query optimization, read replicas
- **Redis**: Clustering for high availability
- **CDN**: Static asset delivery
- **Caching**: Application-level caching strategies

## Security Considerations

### Network Security

- Use Docker networks for service isolation
- Configure firewall rules (UFW/iptables)
- Regular security updates

### Application Security

- Environment variable encryption
- Database connection encryption
- Rate limiting and DDoS protection
- Regular dependency updates

### SSL/TLS Security

- TLS 1.2+ only
- Strong cipher suites
- HSTS headers
- Certificate transparency

## Troubleshooting

### Common Issues

1. **SSL Certificate Issues**:

   ```bash
   # Check certificate validity
   openssl x509 -in nginx/ssl/cert.pem -text -noout

   # Regenerate if needed
   ./scripts/generate-ssl.sh your-domain.com
   ```

2. **Database Connection Issues**:

   ```bash
   # Check database logs
   docker-compose -f docker-compose.prod.yml logs postgres

   # Test connection
   docker-compose -f docker-compose.prod.yml exec backend npm run db:migrate:status
   ```

3. **WebSocket Connection Issues**:

   ```bash
   # Check nginx WebSocket configuration
   docker-compose -f docker-compose.prod.yml exec nginx nginx -t

   # Test WebSocket endpoint
   wscat -c wss://your-domain.com/socket.io/
   ```

### Service Recovery

```bash
# Restart specific service
docker-compose -f docker-compose.prod.yml restart backend

# Full system restart
docker-compose -f docker-compose.prod.yml down
docker-compose -f docker-compose.prod.yml up -d

# Rollback to previous version
git checkout previous-tag
./scripts/deploy.sh --environment production
```

## Disaster Recovery

### Backup Strategy

1. **Database backups**: Daily automated backups
2. **Configuration backups**: Version-controlled configurations
3. **SSL certificate backups**: Secure certificate storage

### Recovery Procedures

1. **Database recovery**:

   ```bash
   docker-compose -f docker-compose.prod.yml exec postgres psql -U postgres -d pizza_poll < backup.sql
   ```

2. **Full system recovery**:
   ```bash
   # Restore from backup
   git clone <repository-url>
   ./scripts/deploy.sh --environment production --domain your-domain.com
   # Restore database from backup
   ```

## Support and Maintenance

### Regular Maintenance Tasks

- [ ] Weekly security updates
- [ ] Monthly dependency updates
- [ ] Quarterly SSL certificate check
- [ ] Database performance optimization
- [ ] Log rotation and cleanup

### Monitoring Setup

Consider implementing:

- Application performance monitoring (APM)
- Log aggregation (ELK stack)
- Uptime monitoring
- Alert notifications

For additional support, refer to the main README.md and component-specific documentation.

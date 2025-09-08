# 🐳 Docker Setup for Pizza Polling App

## 🚀 Quick Start with Docker

### **Development Environment**

1. **Copy environment file:**

   ```bash
   cp .env.example .env
   ```

2. **Start all services:**

   ```bash
   docker-compose up -d
   ```

3. **Access the application:**
   - **Frontend**: http://localhost:5173
   - **Backend API**: http://localhost:3001
   - **PostgreSQL**: localhost:5432
   - **Redis**: localhost:6379

### **Production Environment**

1. **Set up production environment:**

   ```bash
   cp .env.example .env.prod
   # Edit .env.prod with secure passwords and production settings
   ```

2. **Start production services:**

   ```bash
   docker-compose -f docker-compose.prod.yml --env-file .env.prod up -d
   ```

3. **Access via Nginx:**
   - **Application**: http://localhost (port 80)
   - **HTTPS**: https://localhost (port 443, requires SSL setup)

## 📋 Available Commands

### **Development**

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Rebuild and start
docker-compose up -d --build

# Stop and remove volumes (⚠️ deletes data)
docker-compose down -v
```

### **Production**

```bash
# Start production environment
docker-compose -f docker-compose.prod.yml up -d

# View production logs
docker-compose -f docker-compose.prod.yml logs -f

# Stop production environment
docker-compose -f docker-compose.prod.yml down
```

### **Individual Services**

```bash
# Start only database services
docker-compose up -d postgres redis

# Start only backend
docker-compose up -d backend

# Start only frontend
docker-compose up -d frontend

# Rebuild specific service
docker-compose up -d --build backend
```

## 🔧 Service Details

### **PostgreSQL Database**

- **Port**: 5432
- **Database**: pizza_poll_dev
- **User**: postgres
- **Password**: postgres123 (development)

### **Redis Cache**

- **Port**: 6379
- **No password** (development)

### **Backend API**

- **Port**: 3001
- **Environment**: development
- **Hot reload**: enabled with volume mounting

### **Frontend**

- **Port**: 5173
- **Environment**: development
- **Hot reload**: enabled with volume mounting

## 🏥 Health Checks

All services include health checks:

```bash
# Check service health
docker-compose ps

# View health check logs
docker inspect pizza-poll-backend-dev | grep -A 10 Health
```

## 🔍 Troubleshooting

### **Common Issues**

1. **Port conflicts:**

   ```bash
   # Check what's using the ports
   lsof -i :5173
   lsof -i :3001
   lsof -i :5432
   ```

2. **Database connection issues:**

   ```bash
   # Check database logs
   docker-compose logs postgres

   # Connect to database directly
   docker-compose exec postgres psql -U postgres -d pizza_poll_dev
   ```

3. **Frontend not loading:**

   ```bash
   # Check frontend logs
   docker-compose logs frontend

   # Rebuild frontend
   docker-compose up -d --build frontend
   ```

4. **Backend API errors:**

   ```bash
   # Check backend logs
   docker-compose logs backend

   # Access backend container
   docker-compose exec backend sh
   ```

### **Reset Everything**

```bash
# Stop all services and remove volumes
docker-compose down -v

# Remove all images
docker-compose down --rmi all

# Start fresh
docker-compose up -d --build
```

## 📊 Monitoring

### **View Real-time Logs**

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

### **Resource Usage**

```bash
# View container stats
docker stats

# View specific container
docker stats pizza-poll-backend-dev
```

## 🔐 Security Notes

### **Development**

- Uses default passwords (fine for local development)
- No SSL/TLS encryption
- CORS allows localhost origins

### **Production**

- **⚠️ Change all default passwords**
- Set up SSL certificates in `nginx/ssl/`
- Configure proper CORS origins
- Use secure JWT secrets

## 🎯 Next Steps

1. **Database Migration**: Run Prisma migrations in the backend container
2. **SSL Setup**: Configure SSL certificates for production
3. **Environment Variables**: Customize settings in `.env`
4. **Scaling**: Use Docker Swarm or Kubernetes for production scaling

---

**🐳 Your Pizza Polling App is now containerized and ready to run anywhere!**

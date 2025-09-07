# Monitoring and Health Checks

This document describes the comprehensive monitoring and health check system implemented for the Pizza Polling Application backend.

## Overview

The monitoring system provides real-time insights into application performance, health status, error tracking, and system metrics. It includes multiple layers of monitoring:

1. **Health Check Endpoints** - Basic system health and readiness checks
2. **Performance Monitoring** - Real-time performance metrics for API, WebSocket, and database operations
3. **Error Logging** - Structured error tracking and analysis
4. **Structured Logging** - Comprehensive logging infrastructure
5. **Monitoring Dashboard** - Unified view of all system metrics

## Health Check Endpoints

### Basic Health Check

- **Endpoint**: `GET /api/health`
- **Purpose**: Comprehensive health check with system information
- **Response**: System status, uptime, memory usage, database/Redis connectivity

### Readiness Probe

- **Endpoint**: `GET /api/ready`
- **Purpose**: Kubernetes readiness probe
- **Response**: Service readiness status (database required, Redis optional)

### Liveness Probe

- **Endpoint**: `GET /api/live`
- **Purpose**: Kubernetes liveness probe
- **Response**: Simple alive status with uptime

## Performance Monitoring Endpoints

### System Metrics

- **Endpoint**: `GET /api/metrics`
- **Purpose**: Comprehensive system metrics including database, performance, errors, and WebSocket stats
- **Response**: Complete system overview with performance data

### Performance Details

- **Endpoint**: `GET /api/performance?hours=1&type=database`
- **Purpose**: Detailed performance metrics with filtering
- **Parameters**:
  - `hours`: Time range (default: 1)
  - `type`: Filter by metric type (database, websocket, api, system)

### Error Logs

- **Endpoint**: `GET /api/errors?limit=50&level=error&type=DATABASE_ERROR`
- **Purpose**: Error logs and statistics
- **Parameters**:
  - `limit`: Number of errors to return (default: 50)
  - `level`: Filter by log level (error, warn, info, debug)
  - `type`: Filter by error type

### WebSocket Metrics

- **Endpoint**: `GET /api/websocket-metrics?hours=1`
- **Purpose**: WebSocket connection and event metrics
- **Response**: Connection statistics, event performance, recent metrics

### Database Performance

- **Endpoint**: `GET /api/database-performance?hours=1`
- **Purpose**: Database operation performance metrics
- **Response**: Query performance, slow operations, success rates

### Monitoring Dashboard

- **Endpoint**: `GET /api/monitoring-dashboard?hours=1`
- **Purpose**: Comprehensive monitoring dashboard with all metrics
- **Response**: Complete system overview with health status, alerts, and performance data

## Monitoring Services

### Performance Monitoring Service

Tracks and analyzes performance metrics for all system operations:

- **Database Operations**: Query performance, slow queries, connection pool metrics
- **WebSocket Events**: Connection handling, event processing, real-time metrics
- **API Requests**: Response times, success rates, endpoint performance
- **System Metrics**: CPU usage, memory consumption, connection statistics

### Error Logging Service

Provides structured error tracking and analysis:

- **Error Classification**: Automatic error severity classification
- **Context Tracking**: Rich context information for debugging
- **Error Trends**: Statistical analysis of error patterns
- **Specialized Logging**: WebSocket, database, API, and voting error tracking

### Structured Logging Service

Comprehensive logging infrastructure with multiple output formats:

- **Log Levels**: Debug, info, warn, error, fatal
- **Output Options**: Console, file, external service
- **Structured Format**: JSON-based logging for easy parsing
- **Context Enrichment**: Request IDs, session IDs, user context

## Configuration

### Environment Variables

```bash
# Logging Configuration
LOG_LEVEL=info                    # Minimum log level
LOG_TO_FILE=true                  # Enable file logging
LOG_TO_CONSOLE=true               # Enable console logging
LOG_DIRECTORY=./logs              # Log file directory
LOG_MAX_FILE_SIZE=10485760        # Max file size (10MB)
LOG_MAX_FILES=5                   # Max number of log files
STRUCTURED_LOGGING=true           # Enable structured JSON logging

# External Logging (Optional)
EXTERNAL_LOGGING_ENDPOINT=https://logs.example.com/api/logs
EXTERNAL_LOGGING_API_KEY=your-api-key

# Performance Monitoring
SLOW_QUERY_THRESHOLD=1000         # Slow query threshold in ms
PERFORMANCE_RETENTION_HOURS=24    # Metrics retention period
```

### Monitoring Thresholds

The system uses the following thresholds for health assessment:

- **Memory Usage**: Warning at 80%, critical at 90%
- **Response Time**: Warning at 2000ms average
- **Error Rate**: Warning at 5 errors/hour, critical at 10 errors/hour
- **Database Queries**: Slow query threshold at 1000ms

## Integration

### Middleware Integration

The monitoring system is automatically integrated through middleware:

```typescript
// Performance tracking for all API requests
app.use(performanceMiddleware);

// Request tracking with unique IDs
app.use(requestTrackingMiddleware);

// Slow request detection
app.use(slowRequestMiddleware(2000));
```

### Database Monitoring

Database operations are automatically wrapped with performance monitoring:

```typescript
// Automatic performance tracking for database operations
const monitoredDatabaseService = new MonitoredDatabaseService();
```

### WebSocket Monitoring

WebSocket events are tracked automatically:

```typescript
// Connection tracking
performanceMonitoringService.trackConnection("connect");

// Event performance monitoring
performanceMonitoringService.recordWebSocketMetric(
  "join-poll",
  "connection",
  socketId,
  duration,
  success
);
```

## Alerts and Notifications

The monitoring dashboard provides real-time alerts for:

- **Performance Issues**: High response times, slow queries
- **Error Conditions**: High error rates, critical errors
- **Resource Issues**: High memory usage, connection limits
- **System Health**: Database connectivity, service availability

## Production Considerations

### Security

- Restrict monitoring endpoints in production environments
- Use authentication for sensitive monitoring data
- Implement rate limiting for monitoring endpoints

### Performance

- Monitor the monitoring system itself to avoid overhead
- Use appropriate retention periods for metrics
- Consider external monitoring services for production

### Scalability

- Metrics are stored in memory with configurable limits
- Consider external storage for long-term metrics retention
- Implement metric aggregation for high-traffic scenarios

## Usage Examples

### Check System Health

```bash
curl http://localhost:3000/api/health
```

### Get Performance Metrics

```bash
curl http://localhost:3000/api/performance?hours=24
```

### View Monitoring Dashboard

```bash
curl http://localhost:3000/api/monitoring-dashboard
```

### Check Recent Errors

```bash
curl http://localhost:3000/api/errors?limit=10&level=error
```

## Testing

The monitoring system includes comprehensive unit tests:

```bash
# Run monitoring tests
npm test -- --testPathPattern=performance-monitoring.unit.test.ts
```

## Troubleshooting

### Common Issues

1. **High Memory Usage**: Check metrics retention settings
2. **Slow Performance**: Review slow query logs and optimize
3. **Connection Issues**: Check database and Redis connectivity
4. **Missing Metrics**: Verify middleware integration

### Debug Mode

Enable debug logging for detailed monitoring information:

```bash
LOG_LEVEL=debug npm run dev
```

This will provide detailed logs of all monitoring operations and performance metrics.

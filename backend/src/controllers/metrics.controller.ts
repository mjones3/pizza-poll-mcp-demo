import { Request, Response, NextFunction } from "express";
import { databaseService } from "../services/database.service";
import { redisService } from "../services/redis.service";
import { performanceMonitoringService } from "../services/performance-monitoring.service";
import { errorLoggingService } from "../services/error-logging.service";
import { asyncHandler } from "../middleware/errorHandler";

export class MetricsController {
  /**
   * Enhanced health check endpoint
   * GET /api/health
   */
  healthCheck = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const startTime = Date.now();

      // Check database connectivity
      const dbHealthy = await databaseService.healthCheck();
      const dbResponseTime = Date.now() - startTime;

      // Check Redis connectivity
      const redisStartTime = Date.now();
      const redisHealthy = await redisService.healthCheck();
      const redisResponseTime = Date.now() - redisStartTime;

      // Check memory usage
      const memoryUsage = process.memoryUsage();
      const memoryUsageMB = {
        rss: Math.round(memoryUsage.rss / 1024 / 1024),
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        external: Math.round(memoryUsage.external / 1024 / 1024),
      };

      // Calculate uptime
      const uptimeSeconds = process.uptime();
      const uptime = {
        seconds: Math.floor(uptimeSeconds),
        formatted: this.formatUptime(uptimeSeconds),
      };

      // Determine overall status
      let status = "healthy";
      if (!dbHealthy) {
        status = "degraded";
      } else if (!redisHealthy) {
        status = "partial"; // Redis is optional, so partial functionality
      }

      res.json({
        status,
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || "1.0.0",
        environment: process.env.NODE_ENV || "development",
        uptime,
        memory: memoryUsageMB,
        database: {
          status: dbHealthy ? "connected" : "disconnected",
          responseTime: `${dbResponseTime}ms`,
        },
        redis: {
          status: redisHealthy ? "connected" : "disconnected",
          responseTime: `${redisResponseTime}ms`,
          enabled: redisService.isHealthy(),
        },
        node: {
          version: process.version,
          platform: process.platform,
          arch: process.arch,
        },
      });
    }
  );

  /**
   * System metrics endpoint
   * GET /api/metrics
   */
  getMetrics = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const startTime = Date.now();

      try {
        // Get database metrics
        const [totalPolls, totalVotes, activePolls] = await Promise.all([
          databaseService.getAllPolls().then((polls) => polls.length),
          this.getTotalVotesCount(),
          databaseService
            .getAllPolls()
            .then((polls) => polls.filter((p) => p.isActive).length),
        ]);

        // Get active sessions across all polls
        const activeSessions = await this.getTotalActiveSessionsCount();

        // Calculate database response time
        const dbResponseTime = Date.now() - startTime;

        // Get system metrics
        const memoryUsage = process.memoryUsage();
        const cpuUsage = process.cpuUsage();

        // Get performance monitoring data
        const performanceStats =
          performanceMonitoringService.getPerformanceStats(1); // Last hour
        const realTimeStats = performanceMonitoringService.getRealTimeStats();
        const errorStats = errorLoggingService.getErrorStats();
        const errorTrends = errorLoggingService.getErrorTrends(24); // Last 24 hours

        res.json({
          timestamp: new Date().toISOString(),
          database: {
            responseTime: `${dbResponseTime}ms`,
            polls: {
              total: totalPolls,
              active: activePolls,
              inactive: totalPolls - activePolls,
            },
            votes: {
              total: totalVotes,
            },
            sessions: {
              active: activeSessions,
            },
          },
          system: {
            uptime: process.uptime(),
            memory: {
              rss: memoryUsage.rss,
              heapTotal: memoryUsage.heapTotal,
              heapUsed: memoryUsage.heapUsed,
              external: memoryUsage.external,
            },
            cpu: {
              user: cpuUsage.user,
              system: cpuUsage.system,
            },
          },
          performance: {
            realTime: realTimeStats,
            hourly: performanceStats,
            slowQueries: performanceStats.slowQueries.slice(0, 5),
            topEndpoints: performanceStats.topEndpoints.slice(0, 5),
          },
          errors: {
            stats: errorStats,
            trends: {
              totalErrors: errorTrends.totalErrors,
              errorRate: errorTrends.errorRate,
              criticalErrors: errorTrends.criticalErrors,
              topErrorTypes: errorTrends.topErrorTypes.slice(0, 5),
            },
          },
          websockets: {
            connections: performanceStats.connectionStats,
          },
          node: {
            version: process.version,
            platform: process.platform,
            arch: process.arch,
          },
        });
      } catch (error) {
        // If metrics collection fails, return basic info
        res.json({
          timestamp: new Date().toISOString(),
          status: "partial",
          error: "Some metrics unavailable",
          system: {
            uptime: process.uptime(),
            memory: process.memoryUsage(),
          },
        });
      }
    }
  );

  /**
   * Readiness probe endpoint
   * GET /api/ready
   */
  readinessCheck = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const dbHealthy = await databaseService.healthCheck();
      const redisHealthy = await redisService.healthCheck();

      // Database is required, Redis is optional
      if (dbHealthy) {
        res.json({
          status: "ready",
          timestamp: new Date().toISOString(),
          services: {
            database: "connected",
            redis: redisHealthy ? "connected" : "disconnected (optional)",
          },
        });
      } else {
        res.status(503).json({
          status: "not ready",
          reason: "Database connection unavailable",
          timestamp: new Date().toISOString(),
          services: {
            database: "disconnected",
            redis: redisHealthy ? "connected" : "disconnected",
          },
        });
      }
    }
  );

  /**
   * Liveness probe endpoint
   * GET /api/live
   */
  livenessCheck = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      // Simple liveness check - if we can respond, we're alive
      res.json({
        status: "alive",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    }
  );

  /**
   * Performance metrics endpoint
   * GET /api/performance
   */
  getPerformanceMetrics = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const hours = parseInt(req.query.hours as string) || 1;
      const type = req.query.type as string;

      const performanceStats =
        performanceMonitoringService.getPerformanceStats(hours);
      const realTimeStats = performanceMonitoringService.getRealTimeStats();

      let typeSpecificMetrics = {};
      if (type) {
        typeSpecificMetrics = {
          typeMetrics: performanceMonitoringService.getMetricsByType(
            type as any,
            100
          ),
        };
      }

      res.json({
        timestamp: new Date().toISOString(),
        timeRange: `${hours} hour(s)`,
        realTime: realTimeStats,
        performance: performanceStats,
        ...typeSpecificMetrics,
      });
    }
  );

  /**
   * Error logs endpoint
   * GET /api/errors
   */
  getErrorLogs = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const limit = parseInt(req.query.limit as string) || 50;
      const level = req.query.level as string;
      const type = req.query.type as string;

      let errors;
      if (level) {
        errors = errorLoggingService.getErrorsByLevel(level, limit);
      } else if (type) {
        errors = errorLoggingService.getErrorsByType(type, limit);
      } else {
        errors = errorLoggingService.getRecentErrors(limit);
      }

      const errorStats = errorLoggingService.getErrorStats();
      const errorTrends = errorLoggingService.getErrorTrends(24);

      res.json({
        timestamp: new Date().toISOString(),
        errors,
        stats: errorStats,
        trends: errorTrends,
      });
    }
  );

  /**
   * WebSocket metrics endpoint
   * GET /api/websocket-metrics
   */
  getWebSocketMetrics = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const hours = parseInt(req.query.hours as string) || 1;

      const websocketMetrics = performanceMonitoringService.getMetricsByType(
        "websocket",
        100
      );
      const performanceStats =
        performanceMonitoringService.getPerformanceStats(hours);
      const realTimeStats = performanceMonitoringService.getRealTimeStats();

      // Calculate WebSocket specific stats
      const recentMetrics = websocketMetrics.filter(
        (m) => m.timestamp > new Date(Date.now() - hours * 60 * 60 * 1000)
      );

      const eventTypeStats: Record<
        string,
        { count: number; avgDuration: number; successRate: number }
      > = {};
      recentMetrics.forEach((metric) => {
        const wsMetric = metric as any;
        const eventType = wsMetric.eventType || "unknown";

        if (!eventTypeStats[eventType]) {
          eventTypeStats[eventType] = {
            count: 0,
            avgDuration: 0,
            successRate: 0,
          };
        }

        eventTypeStats[eventType].count++;
        eventTypeStats[eventType].avgDuration += metric.duration;
        if (metric.success) {
          eventTypeStats[eventType].successRate++;
        }
      });

      // Calculate averages and success rates
      Object.keys(eventTypeStats).forEach((eventType) => {
        const stats = eventTypeStats[eventType];
        stats.avgDuration = stats.avgDuration / stats.count;
        stats.successRate = (stats.successRate / stats.count) * 100;
      });

      res.json({
        timestamp: new Date().toISOString(),
        timeRange: `${hours} hour(s)`,
        connections: performanceStats.connectionStats,
        realTime: {
          activeConnections: realTimeStats.activeConnections,
          peakConnections: realTimeStats.peakConnections,
          totalConnections: realTimeStats.totalConnections,
        },
        events: eventTypeStats,
        recentMetrics: recentMetrics.slice(0, 20),
      });
    }
  );

  /**
   * Database performance endpoint
   * GET /api/database-performance
   */
  getDatabasePerformance = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const hours = parseInt(req.query.hours as string) || 1;

      const databaseMetrics = performanceMonitoringService.getMetricsByType(
        "database",
        100
      );
      const slowOperations = performanceMonitoringService.getSlowOperations(
        1000,
        20
      );
      const performanceStats =
        performanceMonitoringService.getPerformanceStats(hours);

      // Calculate database specific stats
      const recentMetrics = databaseMetrics.filter(
        (m) => m.timestamp > new Date(Date.now() - hours * 60 * 60 * 1000)
      );

      const operationStats: Record<
        string,
        { count: number; avgDuration: number; successRate: number }
      > = {};
      recentMetrics.forEach((metric) => {
        const operation = metric.operation;

        if (!operationStats[operation]) {
          operationStats[operation] = {
            count: 0,
            avgDuration: 0,
            successRate: 0,
          };
        }

        operationStats[operation].count++;
        operationStats[operation].avgDuration += metric.duration;
        if (metric.success) {
          operationStats[operation].successRate++;
        }
      });

      // Calculate averages and success rates
      Object.keys(operationStats).forEach((operation) => {
        const stats = operationStats[operation];
        stats.avgDuration = stats.avgDuration / stats.count;
        stats.successRate = (stats.successRate / stats.count) * 100;
      });

      res.json({
        timestamp: new Date().toISOString(),
        timeRange: `${hours} hour(s)`,
        operations: operationStats,
        slowQueries: performanceStats.slowQueries,
        slowOperations: slowOperations.filter((op) => op.type === "database"),
        averageResponseTime: performanceStats.averageResponseTime,
        successRate: performanceStats.successRate,
      });
    }
  );

  /**
   * Comprehensive monitoring dashboard endpoint
   * GET /api/monitoring-dashboard
   */
  getMonitoringDashboard = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const hours = parseInt(req.query.hours as string) || 1;

      try {
        // Get all monitoring data in parallel
        const [
          performanceStats,
          realTimeStats,
          errorStats,
          errorTrends,
          totalPolls,
          totalVotes,
          activePolls,
          activeSessions,
        ] = await Promise.all([
          Promise.resolve(
            performanceMonitoringService.getPerformanceStats(hours)
          ),
          Promise.resolve(performanceMonitoringService.getRealTimeStats()),
          Promise.resolve(errorLoggingService.getErrorStats()),
          Promise.resolve(errorLoggingService.getErrorTrends(hours)),
          databaseService.getAllPolls().then((polls) => polls.length),
          this.getTotalVotesCount(),
          databaseService
            .getAllPolls()
            .then((polls) => polls.filter((p) => p.isActive).length),
          this.getTotalActiveSessionsCount(),
        ]);

        // System health indicators
        const memoryUsage = process.memoryUsage();
        const cpuUsage = process.cpuUsage();
        const uptime = process.uptime();

        // Health status calculation
        let healthStatus = "healthy";
        const healthChecks = {
          database: await databaseService.healthCheck(),
          redis: await redisService.healthCheck(),
          memory: memoryUsage.heapUsed / memoryUsage.heapTotal < 0.9, // Less than 90% memory usage
          errors: errorTrends.errorRate < 10, // Less than 10 errors per hour
          performance: realTimeStats.averageResponseTime < 2000, // Less than 2 seconds average
        };

        if (!healthChecks.database) {
          healthStatus = "critical";
        } else if (
          !healthChecks.memory ||
          !healthChecks.errors ||
          !healthChecks.performance
        ) {
          healthStatus = "degraded";
        } else if (!healthChecks.redis) {
          healthStatus = "partial";
        }

        // Performance alerts
        const alerts = [];
        if (realTimeStats.averageResponseTime > 2000) {
          alerts.push({
            type: "performance",
            severity: "warning",
            message: `High average response time: ${realTimeStats.averageResponseTime}ms`,
          });
        }
        if (errorTrends.errorRate > 5) {
          alerts.push({
            type: "errors",
            severity: "warning",
            message: `High error rate: ${errorTrends.errorRate} errors/hour`,
          });
        }
        if (memoryUsage.heapUsed / memoryUsage.heapTotal > 0.8) {
          alerts.push({
            type: "memory",
            severity: "warning",
            message: `High memory usage: ${Math.round(
              (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100
            )}%`,
          });
        }
        if (errorTrends.criticalErrors > 0) {
          alerts.push({
            type: "critical",
            severity: "critical",
            message: `${errorTrends.criticalErrors} critical errors in the last ${hours} hour(s)`,
          });
        }

        res.json({
          timestamp: new Date().toISOString(),
          timeRange: `${hours} hour(s)`,
          healthStatus,
          healthChecks,
          alerts,
          overview: {
            uptime: {
              seconds: Math.floor(uptime),
              formatted: this.formatUptime(uptime),
            },
            requests: {
              total: performanceStats.totalMetrics,
              successRate: performanceStats.successRate,
              errorRate: performanceStats.errorRate,
              averageResponseTime: performanceStats.averageResponseTime,
            },
            database: {
              polls: { total: totalPolls, active: activePolls },
              votes: { total: totalVotes },
              sessions: { active: activeSessions },
            },
            websockets: {
              connections: performanceStats.connectionStats,
              realTime: {
                active: realTimeStats.activeConnections,
                peak: realTimeStats.peakConnections,
              },
            },
            system: {
              memory: {
                used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
                total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
                percentage: Math.round(
                  (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100
                ),
              },
              cpu: {
                user: Math.round((cpuUsage.user / 1000000) * 100) / 100,
                system: Math.round((cpuUsage.system / 1000000) * 100) / 100,
              },
            },
          },
          performance: {
            topEndpoints: performanceStats.topEndpoints.slice(0, 5),
            slowQueries: performanceStats.slowQueries.slice(0, 5),
            recentErrors: realTimeStats.recentErrors,
          },
          errors: {
            total: errorTrends.totalErrors,
            rate: errorTrends.errorRate,
            critical: errorTrends.criticalErrors,
            byType: errorTrends.topErrorTypes.slice(0, 5),
            recent: errorStats.recent.slice(0, 5),
          },
        });
      } catch (error) {
        console.error("Error generating monitoring dashboard:", error);
        res.status(500).json({
          timestamp: new Date().toISOString(),
          error: "Failed to generate monitoring dashboard",
          healthStatus: "unknown",
        });
      }
    }
  );

  // Helper methods
  private formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (secs > 0) parts.push(`${secs}s`);

    return parts.join(" ") || "0s";
  }

  private async getTotalVotesCount(): Promise<number> {
    try {
      const polls = await databaseService.getAllPolls();
      let totalVotes = 0;

      for (const poll of polls) {
        const pollVotes = await databaseService.getTotalVotesForPoll(poll.id);
        totalVotes += pollVotes;
      }

      return totalVotes;
    } catch (error) {
      console.error("Error getting total votes count:", error);
      return 0;
    }
  }

  private async getTotalActiveSessionsCount(): Promise<number> {
    try {
      const polls = await databaseService.getAllPolls();
      let totalActiveSessions = 0;

      for (const poll of polls) {
        const activeSessions = await databaseService.getActiveSessionCount(
          poll.id
        );
        totalActiveSessions += activeSessions;
      }

      return totalActiveSessions;
    } catch (error) {
      console.error("Error getting total active sessions count:", error);
      return 0;
    }
  }
}

export const metricsController = new MetricsController();

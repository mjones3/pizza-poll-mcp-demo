import { EventEmitter } from "events";

interface PerformanceMetric {
  id: string;
  timestamp: Date;
  type: "database" | "websocket" | "api" | "system";
  operation: string;
  duration: number;
  success: boolean;
  metadata?: Record<string, any>;
}

interface DatabaseMetric extends PerformanceMetric {
  type: "database";
  query?: string;
  rowsAffected?: number;
  connectionPoolSize?: number;
}

interface WebSocketMetric extends PerformanceMetric {
  type: "websocket";
  eventType: string;
  socketId: string;
  sessionId?: string;
  pollId?: string;
  participantCount?: number;
}

interface ApiMetric extends PerformanceMetric {
  type: "api";
  endpoint: string;
  method: string;
  statusCode: number;
  requestSize?: number;
  responseSize?: number;
}

interface SystemMetric extends PerformanceMetric {
  type: "system";
  cpuUsage?: number;
  memoryUsage?: number;
  activeConnections?: number;
}

interface PerformanceStats {
  totalMetrics: number;
  averageResponseTime: number;
  successRate: number;
  errorRate: number;
  slowQueries: PerformanceMetric[];
  topEndpoints: Array<{ endpoint: string; count: number; avgDuration: number }>;
  connectionStats: {
    active: number;
    peak: number;
    total: number;
  };
}

class PerformanceMonitoringService extends EventEmitter {
  private metrics: PerformanceMetric[] = [];
  private maxMetricsSize: number = 10000;
  private retentionHours: number = 24;
  private slowQueryThreshold: number = 1000; // 1 second
  private connectionStats = {
    active: 0,
    peak: 0,
    total: 0,
  };

  constructor() {
    super();
    this.startPeriodicCleanup();
    this.startSystemMetricsCollection();
  }

  /**
   * Record a database operation metric
   */
  recordDatabaseMetric(
    operation: string,
    duration: number,
    success: boolean,
    metadata?: {
      query?: string;
      rowsAffected?: number;
      connectionPoolSize?: number;
    }
  ): void {
    const metric: DatabaseMetric = {
      id: this.generateId(),
      timestamp: new Date(),
      type: "database",
      operation,
      duration,
      success,
      metadata,
      query: metadata?.query,
      rowsAffected: metadata?.rowsAffected,
      connectionPoolSize: metadata?.connectionPoolSize,
    };

    this.addMetric(metric);

    // Emit event for slow queries
    if (duration > this.slowQueryThreshold) {
      this.emit("slowQuery", metric);
    }
  }

  /**
   * Record a WebSocket operation metric
   */
  recordWebSocketMetric(
    operation: string,
    eventType: string,
    socketId: string,
    duration: number,
    success: boolean,
    metadata?: {
      sessionId?: string;
      pollId?: string;
      participantCount?: number;
    }
  ): void {
    const metric: WebSocketMetric = {
      id: this.generateId(),
      timestamp: new Date(),
      type: "websocket",
      operation,
      eventType,
      socketId,
      duration,
      success,
      metadata,
      sessionId: metadata?.sessionId,
      pollId: metadata?.pollId,
      participantCount: metadata?.participantCount,
    };

    this.addMetric(metric);
  }

  /**
   * Record an API operation metric
   */
  recordApiMetric(
    operation: string,
    endpoint: string,
    method: string,
    statusCode: number,
    duration: number,
    metadata?: {
      requestSize?: number;
      responseSize?: number;
    }
  ): void {
    const metric: ApiMetric = {
      id: this.generateId(),
      timestamp: new Date(),
      type: "api",
      operation,
      endpoint,
      method,
      statusCode,
      duration,
      success: statusCode < 400,
      metadata,
      requestSize: metadata?.requestSize,
      responseSize: metadata?.responseSize,
    };

    this.addMetric(metric);
  }

  /**
   * Record a system metric
   */
  recordSystemMetric(
    operation: string,
    duration: number,
    success: boolean,
    metadata?: {
      cpuUsage?: number;
      memoryUsage?: number;
      activeConnections?: number;
    }
  ): void {
    const metric: SystemMetric = {
      id: this.generateId(),
      timestamp: new Date(),
      type: "system",
      operation,
      duration,
      success,
      metadata,
      cpuUsage: metadata?.cpuUsage,
      memoryUsage: metadata?.memoryUsage,
      activeConnections: metadata?.activeConnections,
    };

    this.addMetric(metric);
  }

  /**
   * Track WebSocket connection events
   */
  trackConnection(action: "connect" | "disconnect"): void {
    if (action === "connect") {
      this.connectionStats.active++;
      this.connectionStats.total++;
      if (this.connectionStats.active > this.connectionStats.peak) {
        this.connectionStats.peak = this.connectionStats.active;
      }
    } else {
      this.connectionStats.active = Math.max(
        0,
        this.connectionStats.active - 1
      );
    }

    this.emit("connectionChange", this.connectionStats);
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(hours: number = 1): PerformanceStats {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
    const recentMetrics = this.metrics.filter((m) => m.timestamp > cutoff);

    if (recentMetrics.length === 0) {
      return {
        totalMetrics: 0,
        averageResponseTime: 0,
        successRate: 0,
        errorRate: 0,
        slowQueries: [],
        topEndpoints: [],
        connectionStats: this.connectionStats,
      };
    }

    const totalDuration = recentMetrics.reduce((sum, m) => sum + m.duration, 0);
    const successfulMetrics = recentMetrics.filter((m) => m.success);
    const slowQueries = recentMetrics
      .filter(
        (m) => m.type === "database" && m.duration > this.slowQueryThreshold
      )
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 10);

    // Calculate top endpoints
    const endpointStats: Record<
      string,
      { count: number; totalDuration: number }
    > = {};
    recentMetrics
      .filter((m) => m.type === "api")
      .forEach((m) => {
        const metric = m as ApiMetric;
        const key = `${metric.method} ${metric.endpoint}`;
        if (!endpointStats[key]) {
          endpointStats[key] = { count: 0, totalDuration: 0 };
        }
        endpointStats[key].count++;
        endpointStats[key].totalDuration += metric.duration;
      });

    const topEndpoints = Object.entries(endpointStats)
      .map(([endpoint, stats]) => ({
        endpoint,
        count: stats.count,
        avgDuration: stats.totalDuration / stats.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalMetrics: recentMetrics.length,
      averageResponseTime: totalDuration / recentMetrics.length,
      successRate: (successfulMetrics.length / recentMetrics.length) * 100,
      errorRate:
        ((recentMetrics.length - successfulMetrics.length) /
          recentMetrics.length) *
        100,
      slowQueries,
      topEndpoints,
      connectionStats: this.connectionStats,
    };
  }

  /**
   * Get metrics by type
   */
  getMetricsByType(
    type: PerformanceMetric["type"],
    limit: number = 100
  ): PerformanceMetric[] {
    return this.metrics
      .filter((m) => m.type === type)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get slow operations
   */
  getSlowOperations(
    thresholdMs: number = 1000,
    limit: number = 50
  ): PerformanceMetric[] {
    return this.metrics
      .filter((m) => m.duration > thresholdMs)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit);
  }

  /**
   * Get error metrics
   */
  getErrorMetrics(limit: number = 50): PerformanceMetric[] {
    return this.metrics
      .filter((m) => !m.success)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get real-time performance summary
   */
  getRealTimeStats(): {
    activeConnections: number;
    peakConnections: number;
    totalConnections: number;
    recentErrors: number;
    averageResponseTime: number;
    slowQueries: number;
  } {
    const last5Minutes = new Date(Date.now() - 5 * 60 * 1000);
    const recentMetrics = this.metrics.filter(
      (m) => m.timestamp > last5Minutes
    );

    const recentErrors = recentMetrics.filter((m) => !m.success).length;
    const avgResponseTime =
      recentMetrics.length > 0
        ? recentMetrics.reduce((sum, m) => sum + m.duration, 0) /
          recentMetrics.length
        : 0;
    const slowQueries = recentMetrics.filter(
      (m) => m.type === "database" && m.duration > this.slowQueryThreshold
    ).length;

    return {
      activeConnections: this.connectionStats.active,
      peakConnections: this.connectionStats.peak,
      totalConnections: this.connectionStats.total,
      recentErrors,
      averageResponseTime: Math.round(avgResponseTime),
      slowQueries,
    };
  }

  /**
   * Clear all metrics
   */
  clearMetrics(): void {
    this.metrics = [];
    this.connectionStats = { active: 0, peak: 0, total: 0 };
  }

  /**
   * Export metrics for analysis
   */
  exportMetrics(): string {
    return JSON.stringify(
      {
        metrics: this.metrics,
        connectionStats: this.connectionStats,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }

  private addMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric);

    // Maintain metrics size
    if (this.metrics.length > this.maxMetricsSize) {
      this.metrics.shift();
    }

    // Emit metric event for real-time monitoring
    this.emit("metric", metric);
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private startPeriodicCleanup(): void {
    setInterval(() => {
      const cutoff = new Date(
        Date.now() - this.retentionHours * 60 * 60 * 1000
      );
      this.metrics = this.metrics.filter((m) => m.timestamp > cutoff);
    }, 60 * 60 * 1000); // Clean up every hour
  }

  private startSystemMetricsCollection(): void {
    setInterval(() => {
      const memoryUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();

      this.recordSystemMetric("system_health_check", 0, true, {
        cpuUsage: (cpuUsage.user + cpuUsage.system) / 1000000, // Convert to seconds
        memoryUsage: memoryUsage.heapUsed / 1024 / 1024, // Convert to MB
        activeConnections: this.connectionStats.active,
      });
    }, 30000); // Collect every 30 seconds
  }
}

// Export singleton instance
export const performanceMonitoringService = new PerformanceMonitoringService();

import { performanceMonitoringService } from "../services/performance-monitoring.service";
import { errorLoggingService } from "../services/error-logging.service";
import { structuredLoggingService } from "../services/structured-logging.service";

describe("Performance Monitoring Service", () => {
  beforeEach(() => {
    // Clear metrics before each test
    performanceMonitoringService.clearMetrics();
  });

  describe("Database Metrics", () => {
    it("should record database metrics", () => {
      performanceMonitoringService.recordDatabaseMetric(
        "createPoll",
        150,
        true,
        { rowsAffected: 1 }
      );

      const stats = performanceMonitoringService.getPerformanceStats(1);
      expect(stats.totalMetrics).toBe(1);
      expect(stats.averageResponseTime).toBe(150);
      expect(stats.successRate).toBe(100);
    });

    it("should track slow database operations", () => {
      performanceMonitoringService.recordDatabaseMetric(
        "slowQuery",
        2000,
        true
      );

      const slowOps = performanceMonitoringService.getSlowOperations(1000);
      expect(slowOps).toHaveLength(1);
      expect(slowOps[0].operation).toBe("slowQuery");
      expect(slowOps[0].duration).toBe(2000);
    });
  });

  describe("WebSocket Metrics", () => {
    it("should record WebSocket metrics", () => {
      performanceMonitoringService.recordWebSocketMetric(
        "join-poll",
        "connection",
        "socket123",
        50,
        true,
        { pollId: "poll123" }
      );

      const wsMetrics =
        performanceMonitoringService.getMetricsByType("websocket");
      expect(wsMetrics).toHaveLength(1);
      expect(wsMetrics[0].operation).toBe("join-poll");
    });

    it("should track connection statistics", () => {
      performanceMonitoringService.trackConnection("connect");
      performanceMonitoringService.trackConnection("connect");
      performanceMonitoringService.trackConnection("disconnect");

      const realTimeStats = performanceMonitoringService.getRealTimeStats();
      expect(realTimeStats.activeConnections).toBe(1);
      expect(realTimeStats.peakConnections).toBe(2);
      expect(realTimeStats.totalConnections).toBe(2);
    });
  });

  describe("API Metrics", () => {
    it("should record API metrics", () => {
      performanceMonitoringService.recordApiMetric(
        "GET /api/polls",
        "/api/polls",
        "GET",
        200,
        100,
        { requestSize: 0, responseSize: 1024 }
      );

      const stats = performanceMonitoringService.getPerformanceStats(1);
      expect(stats.totalMetrics).toBe(1);
      expect(stats.topEndpoints).toHaveLength(1);
      expect(stats.topEndpoints[0].endpoint).toBe("GET /api/polls");
    });
  });

  describe("System Metrics", () => {
    it("should record system metrics", () => {
      performanceMonitoringService.recordSystemMetric("health_check", 0, true, {
        cpuUsage: 25.5,
        memoryUsage: 128,
      });

      const systemMetrics =
        performanceMonitoringService.getMetricsByType("system");
      expect(systemMetrics).toHaveLength(1);
      expect(systemMetrics[0].operation).toBe("health_check");
    });
  });

  describe("Performance Statistics", () => {
    it("should calculate performance statistics correctly", () => {
      // Add some test metrics
      performanceMonitoringService.recordApiMetric(
        "GET /test",
        "/test",
        "GET",
        200,
        100
      );
      performanceMonitoringService.recordApiMetric(
        "POST /test",
        "/test",
        "POST",
        201,
        150
      );
      performanceMonitoringService.recordApiMetric(
        "GET /error",
        "/error",
        "GET",
        500,
        200
      );

      const stats = performanceMonitoringService.getPerformanceStats(1);

      expect(stats.totalMetrics).toBe(3);
      expect(stats.averageResponseTime).toBe(150); // (100 + 150 + 200) / 3
      expect(stats.successRate).toBe(66.66666666666666); // 2 out of 3 successful
      expect(stats.errorRate).toBe(33.33333333333333); // 1 out of 3 failed
    });

    it("should return empty stats when no metrics exist", () => {
      const stats = performanceMonitoringService.getPerformanceStats(1);

      expect(stats.totalMetrics).toBe(0);
      expect(stats.averageResponseTime).toBe(0);
      expect(stats.successRate).toBe(0);
      expect(stats.errorRate).toBe(0);
      expect(stats.slowQueries).toHaveLength(0);
      expect(stats.topEndpoints).toHaveLength(0);
    });
  });
});

describe("Error Logging Service", () => {
  beforeEach(() => {
    // Clear error logs before each test
    errorLoggingService.clearLogs();
  });

  describe("Error Logging", () => {
    it("should log errors with context", () => {
      const error = new Error("Test error");
      errorLoggingService.logError("Test message", error, {
        userId: "user123",
      });

      const recentErrors = errorLoggingService.getRecentErrors(10);
      expect(recentErrors).toHaveLength(1);
      expect(recentErrors[0].message).toBe("Test message");
      expect(recentErrors[0].error).toBe(error);
    });

    it("should log WebSocket errors", () => {
      const error = new Error("WebSocket error");
      errorLoggingService.logWebSocketError(
        "Connection failed",
        error,
        "socket123",
        "session456",
        "poll789"
      );

      const wsErrors = errorLoggingService.getErrorsByType("WEBSOCKET_ERROR");
      expect(wsErrors).toHaveLength(1);
      expect(wsErrors[0].context?.socketId).toBe("socket123");
    });

    it("should log database errors", () => {
      const error = new Error("Database error");
      errorLoggingService.logDatabaseError(
        "Query failed",
        error,
        "SELECT * FROM polls",
        ["param1"]
      );

      const dbErrors = errorLoggingService.getErrorsByType("DATABASE_ERROR");
      expect(dbErrors).toHaveLength(1);
      expect(dbErrors[0].context?.query).toBe("SELECT * FROM polls");
    });
  });

  describe("Error Statistics", () => {
    it("should calculate error statistics", () => {
      errorLoggingService.logError("Error 1", new Error("Test 1"));
      errorLoggingService.logError("Warning 1", undefined, {}, "warn");
      errorLoggingService.logError("Error 2", new Error("Test 2"));

      const stats = errorLoggingService.getErrorStats();
      expect(stats.total).toBe(3);
      expect(stats.byLevel.error).toBe(2);
      expect(stats.byLevel.warn).toBe(1);
    });

    it("should get error trends", () => {
      errorLoggingService.logError("Error 1", new Error("Test 1"));
      errorLoggingService.logError("Error 2", new Error("Test 2"));

      const trends = errorLoggingService.getErrorTrends(1);
      expect(trends.totalErrors).toBe(2);
      expect(trends.errorRate).toBe(2); // 2 errors per hour
    });
  });
});

describe("Structured Logging Service", () => {
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, "info").mockImplementation();
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  describe("Logging Methods", () => {
    it("should log info messages", () => {
      structuredLoggingService.info("Test info message", { key: "value" });
      expect(consoleSpy).toHaveBeenCalled();
    });

    it("should log error messages", () => {
      const errorSpy = jest.spyOn(console, "error").mockImplementation();
      const error = new Error("Test error");

      structuredLoggingService.error("Test error message", error);
      expect(errorSpy).toHaveBeenCalled();

      errorSpy.mockRestore();
    });

    it("should log API requests", () => {
      structuredLoggingService.logApiRequest(
        "GET",
        "/api/test",
        200,
        150,
        "req123"
      );
      expect(consoleSpy).toHaveBeenCalled();
    });

    it("should log WebSocket events", () => {
      structuredLoggingService.logWebSocketEvent(
        "connect",
        "socket123",
        true,
        50
      );
      expect(consoleSpy).toHaveBeenCalled();
    });

    it("should log database operations", () => {
      structuredLoggingService.logDatabaseOperation("createPoll", true, 100);
      expect(consoleSpy).toHaveBeenCalled();
    });

    it("should log performance metrics", () => {
      structuredLoggingService.logPerformanceMetric("response_time", 150, "ms");
      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe("Configuration", () => {
    it("should get current configuration", () => {
      const config = structuredLoggingService.getConfig();
      expect(config).toHaveProperty("logLevel");
      expect(config).toHaveProperty("logToConsole");
      expect(config).toHaveProperty("logToFile");
    });

    it("should update configuration", () => {
      const originalConfig = structuredLoggingService.getConfig();

      structuredLoggingService.updateConfig({ logLevel: "debug" });

      const updatedConfig = structuredLoggingService.getConfig();
      expect(updatedConfig.logLevel).toBe("debug");
      expect(updatedConfig.logToConsole).toBe(originalConfig.logToConsole);
    });
  });
});

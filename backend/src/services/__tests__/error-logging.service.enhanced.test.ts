import { errorLoggingService } from "../error-logging.service";

describe("Enhanced Error Logging Service", () => {
  beforeEach(() => {
    errorLoggingService.clearLogs();
  });

  describe("Error Logging", () => {
    it("should log errors with context", () => {
      const error = new Error("Test error");
      const context = { userId: "123", action: "vote" };

      errorLoggingService.logError("Test error message", error, context);

      const recentErrors = errorLoggingService.getRecentErrors(1);
      expect(recentErrors).toHaveLength(1);
      expect(recentErrors[0].message).toBe("Test error message");
      expect(recentErrors[0].context).toEqual(context);
      expect(recentErrors[0].stack).toBe(error.stack);
    });

    it("should log different error levels", () => {
      errorLoggingService.logError("Error message", undefined, {}, "error");
      errorLoggingService.logError("Warning message", undefined, {}, "warn");
      errorLoggingService.logError("Info message", undefined, {}, "info");
      errorLoggingService.logError("Debug message", undefined, {}, "debug");

      const recentErrors = errorLoggingService.getRecentErrors();
      expect(recentErrors).toHaveLength(4);

      const levels = recentErrors.map((log) => log.level);
      expect(levels).toContain("error");
      expect(levels).toContain("warn");
      expect(levels).toContain("info");
      expect(levels).toContain("debug");
    });

    it("should maintain log size limit", () => {
      // Add more than max log size
      for (let i = 0; i < 1100; i++) {
        errorLoggingService.logError(`Error ${i}`);
      }

      const recentErrors = errorLoggingService.getRecentErrors();
      expect(recentErrors.length).toBeLessThanOrEqual(1000);
    });
  });

  describe("Specialized Error Logging", () => {
    it("should log WebSocket errors with context", () => {
      const error = new Error("WebSocket connection failed");
      const socketId = "socket123";
      const sessionId = "session456";
      const pollId = "poll789";

      errorLoggingService.logWebSocketError(
        "WebSocket error occurred",
        error,
        socketId,
        sessionId,
        pollId
      );

      const recentErrors = errorLoggingService.getRecentErrors(1);
      expect(recentErrors[0].context?.type).toBe("WEBSOCKET_ERROR");
      expect(recentErrors[0].context?.socketId).toBe(socketId);
      expect(recentErrors[0].context?.sessionId).toBe(sessionId);
      expect(recentErrors[0].context?.pollId).toBe(pollId);
    });

    it("should log database errors with query context", () => {
      const error = new Error("Database query failed");
      const query = "SELECT * FROM polls WHERE id = ?";
      const params = ["poll123"];

      errorLoggingService.logDatabaseError(
        "Database operation failed",
        error,
        query,
        params
      );

      const recentErrors = errorLoggingService.getRecentErrors(1);
      expect(recentErrors[0].context?.type).toBe("DATABASE_ERROR");
      expect(recentErrors[0].context?.query).toBe(query);
      expect(recentErrors[0].context?.params).toEqual(params);
    });

    it("should log API errors with request context", () => {
      const error = new Error("API request failed");
      const endpoint = "/api/polls";
      const method = "POST";
      const statusCode = 500;
      const requestId = "req123";

      errorLoggingService.logApiError(
        "API error occurred",
        error,
        endpoint,
        method,
        statusCode,
        requestId
      );

      const recentErrors = errorLoggingService.getRecentErrors(1);
      expect(recentErrors[0].context?.type).toBe("API_ERROR");
      expect(recentErrors[0].context?.endpoint).toBe(endpoint);
      expect(recentErrors[0].context?.method).toBe(method);
      expect(recentErrors[0].context?.statusCode).toBe(statusCode);
      expect(recentErrors[0].context?.requestId).toBe(requestId);
    });

    it("should log voting errors with voting context", () => {
      const error = new Error("Vote submission failed");
      const pollId = "poll123";
      const sessionId = "session456";
      const optionId = "option789";

      errorLoggingService.logVotingError(
        "Voting error occurred",
        error,
        pollId,
        sessionId,
        optionId
      );

      const recentErrors = errorLoggingService.getRecentErrors(1);
      expect(recentErrors[0].context?.type).toBe("VOTING_ERROR");
      expect(recentErrors[0].context?.pollId).toBe(pollId);
      expect(recentErrors[0].context?.sessionId).toBe(sessionId);
      expect(recentErrors[0].context?.optionId).toBe(optionId);
    });
  });

  describe("Error Statistics", () => {
    it("should provide error statistics", () => {
      errorLoggingService.logError(
        "Error 1",
        undefined,
        { type: "TYPE_A" },
        "error"
      );
      errorLoggingService.logError(
        "Error 2",
        undefined,
        { type: "TYPE_A" },
        "warn"
      );
      errorLoggingService.logError(
        "Error 3",
        undefined,
        { type: "TYPE_B" },
        "error"
      );

      const stats = errorLoggingService.getErrorStats();
      expect(stats.total).toBe(3);
      expect(stats.byLevel.error).toBe(2);
      expect(stats.byLevel.warn).toBe(1);
      expect(stats.byType.TYPE_A).toBe(2);
      expect(stats.byType.TYPE_B).toBe(1);
    });

    it("should filter errors by type", () => {
      errorLoggingService.logError("Error 1", undefined, {
        type: "WEBSOCKET_ERROR",
      });
      errorLoggingService.logError("Error 2", undefined, {
        type: "DATABASE_ERROR",
      });
      errorLoggingService.logError("Error 3", undefined, {
        type: "WEBSOCKET_ERROR",
      });

      const websocketErrors =
        errorLoggingService.getErrorsByType("WEBSOCKET_ERROR");
      expect(websocketErrors).toHaveLength(2);

      const databaseErrors =
        errorLoggingService.getErrorsByType("DATABASE_ERROR");
      expect(databaseErrors).toHaveLength(1);
    });

    it("should filter errors by level", () => {
      errorLoggingService.logError("Error 1", undefined, {}, "error");
      errorLoggingService.logError("Warning 1", undefined, {}, "warn");
      errorLoggingService.logError("Error 2", undefined, {}, "error");

      const errors = errorLoggingService.getErrorsByLevel("error");
      expect(errors).toHaveLength(2);

      const warnings = errorLoggingService.getErrorsByLevel("warn");
      expect(warnings).toHaveLength(1);
    });
  });

  describe("Critical Error Detection", () => {
    it("should detect critical errors", () => {
      errorLoggingService.logError(
        "Critical error",
        undefined,
        { type: "CRITICAL_ERROR" },
        "error"
      );

      expect(errorLoggingService.hasCriticalErrors()).toBe(true);
    });

    it("should not detect critical errors when none exist", () => {
      errorLoggingService.logError(
        "Normal error",
        undefined,
        { type: "NORMAL_ERROR" },
        "error"
      );

      expect(errorLoggingService.hasCriticalErrors()).toBe(false);
    });

    it("should calculate error rate", () => {
      // Add errors within the time window
      for (let i = 0; i < 5; i++) {
        errorLoggingService.logError(`Error ${i}`, undefined, {}, "error");
      }

      const errorRate = errorLoggingService.getErrorRate(60); // errors per minute
      expect(errorRate).toBeGreaterThan(0);
    });
  });

  describe("Error Report Creation", () => {
    it("should create error reports with severity", () => {
      const error = new Error("Test error");
      const context = { type: "WEBSOCKET_ERROR" };

      const report = errorLoggingService.createErrorReport(error, context);

      expect(report.id).toBeDefined();
      expect(report.timestamp).toBeDefined();
      expect(report.message).toBe("Test error");
      expect(report.stack).toBe(error.stack);
      expect(report.context).toEqual(context);
      expect(report.severity).toBeDefined();
    });

    it("should determine severity correctly", () => {
      const criticalError = new Error("Database connection failed");
      const criticalReport =
        errorLoggingService.createErrorReport(criticalError);
      expect(criticalReport.severity).toBe("critical");

      const highError = new Error("WebSocket connection failed");
      const highReport = errorLoggingService.createErrorReport(highError);
      expect(highReport.severity).toBe("high");

      const mediumError = new Error("Validation failed");
      const mediumReport = errorLoggingService.createErrorReport(mediumError);
      expect(mediumReport.severity).toBe("medium");

      const lowError = new Error("Minor issue");
      const lowReport = errorLoggingService.createErrorReport(lowError);
      expect(lowReport.severity).toBe("low");
    });
  });

  describe("Error Trends", () => {
    it("should provide error trends", () => {
      // Add errors with different types
      errorLoggingService.logError(
        "Error 1",
        undefined,
        { type: "WEBSOCKET_ERROR" },
        "error"
      );
      errorLoggingService.logError(
        "Error 2",
        undefined,
        { type: "DATABASE_ERROR" },
        "error"
      );
      errorLoggingService.logError(
        "Error 3",
        undefined,
        { type: "WEBSOCKET_ERROR" },
        "error"
      );
      errorLoggingService.logError(
        "Critical error",
        undefined,
        { type: "CRITICAL_ERROR" },
        "error"
      );

      const trends = errorLoggingService.getErrorTrends(24);

      expect(trends.totalErrors).toBe(4);
      expect(trends.topErrorTypes).toHaveLength(3);
      expect(trends.topErrorTypes[0].type).toBe("WEBSOCKET_ERROR");
      expect(trends.topErrorTypes[0].count).toBe(2);
      expect(trends.errorRate).toBeGreaterThan(0);
      expect(trends.criticalErrors).toBe(1);
      expect(trends.errorsByHour).toBeDefined();
    });

    it("should group errors by hour", () => {
      errorLoggingService.logError("Error 1", undefined, {}, "error");

      const trends = errorLoggingService.getErrorTrends(24);
      const currentHour = new Date().toISOString().slice(0, 13);

      expect(trends.errorsByHour[currentHour]).toBe(1);
    });
  });

  describe("Log Management", () => {
    it("should export logs", () => {
      errorLoggingService.logError("Test error 1");
      errorLoggingService.logError("Test error 2");

      const exportedLogs = errorLoggingService.exportLogs();
      const parsedLogs = JSON.parse(exportedLogs);

      expect(Array.isArray(parsedLogs)).toBe(true);
      expect(parsedLogs).toHaveLength(2);
    });

    it("should clear logs", () => {
      errorLoggingService.logError("Test error");
      expect(errorLoggingService.getRecentErrors()).toHaveLength(1);

      errorLoggingService.clearLogs();
      expect(errorLoggingService.getRecentErrors()).toHaveLength(0);
    });
  });
});

import request from "supertest";
import { app } from "../../index";
import { errorLoggingService } from "../../services/error-logging.service";

describe("Error Controller", () => {
  beforeEach(() => {
    errorLoggingService.clearLogs();
  });

  describe("POST /api/errors/report", () => {
    it("should accept client error reports", async () => {
      const errorReport = {
        type: "WEBSOCKET_ERROR",
        message: "Connection failed",
        stack: "Error: Connection failed\n    at test.js:1:1",
        context: { userId: "123" },
        userAgent: "Mozilla/5.0",
        url: "http://localhost:3000",
        timestamp: new Date().toISOString(),
      };

      const response = await request(app)
        .post("/api/errors/report")
        .send(errorReport)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("Error reported successfully");

      // Check that error was logged
      const recentErrors = errorLoggingService.getRecentErrors(1);
      expect(recentErrors).toHaveLength(1);
      expect(recentErrors[0].message).toContain("Connection failed");
    });

    it("should validate error report data", async () => {
      const invalidReport = {
        // Missing required fields
        message: "Test error",
      };

      await request(app)
        .post("/api/errors/report")
        .send(invalidReport)
        .expect(400);
    });
  });

  describe("GET /api/errors/health", () => {
    it("should return system health status", async () => {
      const response = await request(app).get("/api/errors/health").expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty("status");
      expect(response.body.data).toHaveProperty("timestamp");
      expect(response.body.data).toHaveProperty("errors");
      expect(response.body.data).toHaveProperty("uptime");
      expect(response.body.data).toHaveProperty("memory");
    });

    it("should report healthy status with no errors", async () => {
      const response = await request(app).get("/api/errors/health").expect(200);

      expect(response.body.data.status).toBe("healthy");
      expect(response.body.data.errors.total).toBe(0);
      expect(response.body.data.errors.hasCritical).toBe(false);
    });
  });

  describe("GET /api/errors/stats", () => {
    it("should return error statistics", async () => {
      // Add some test errors
      errorLoggingService.logError("Test error 1", undefined, {
        type: "TEST_ERROR",
      });
      errorLoggingService.logError("Test error 2", undefined, {
        type: "TEST_ERROR",
      });

      const response = await request(app).get("/api/errors/stats").expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.total).toBe(2);
      expect(response.body.data.byType.TEST_ERROR).toBe(2);
    });
  });

  describe("GET /api/errors/recent", () => {
    it("should return recent errors", async () => {
      // Add a test error
      errorLoggingService.logError("Recent test error", undefined, {
        type: "TEST_ERROR",
      });

      const response = await request(app).get("/api/errors/recent").expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].message).toContain("Recent test error");
    });

    it("should filter errors by level", async () => {
      errorLoggingService.logError(
        "Error message",
        undefined,
        undefined,
        "error"
      );
      errorLoggingService.logError(
        "Warning message",
        undefined,
        undefined,
        "warn"
      );

      const response = await request(app)
        .get("/api/errors/recent?level=error")
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].level).toBe("error");
    });

    it("should filter errors by type", async () => {
      errorLoggingService.logError("Type A error", undefined, {
        type: "TYPE_A",
      });
      errorLoggingService.logError("Type B error", undefined, {
        type: "TYPE_B",
      });

      const response = await request(app)
        .get("/api/errors/recent?type=TYPE_A")
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].context.type).toBe("TYPE_A");
    });
  });

  describe("DELETE /api/errors/clear", () => {
    it("should clear error logs", async () => {
      // Add some test errors
      errorLoggingService.logError("Test error 1");
      errorLoggingService.logError("Test error 2");

      expect(errorLoggingService.getRecentErrors()).toHaveLength(2);

      const response = await request(app)
        .delete("/api/errors/clear")
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("Error logs cleared successfully");
      expect(errorLoggingService.getRecentErrors()).toHaveLength(0);
    });
  });

  describe("GET /api/errors/export", () => {
    it("should export error logs as JSON", async () => {
      // Add a test error
      errorLoggingService.logError("Export test error");

      const response = await request(app).get("/api/errors/export").expect(200);

      expect(response.headers["content-type"]).toBe(
        "application/json; charset=utf-8"
      );
      expect(response.headers["content-disposition"]).toBe(
        'attachment; filename="error-logs.json"'
      );

      const logs = JSON.parse(response.text);
      expect(Array.isArray(logs)).toBe(true);
      expect(logs).toHaveLength(1);
      expect(logs[0].message).toContain("Export test error");
    });
  });
});

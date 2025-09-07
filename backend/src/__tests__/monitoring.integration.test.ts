import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";
import { redisService } from "../services/redis.service";

describe("Monitoring Endpoints", () => {
  beforeAll(async () => {
    await databaseService.initialize();
    try {
      await redisService.initialize();
    } catch (error) {
      console.warn("Redis not available for tests");
    }
  });

  afterAll(async () => {
    await databaseService.cleanup();
    await redisService.cleanup();
  });

  describe("GET /api/health", () => {
    it("should return health status", async () => {
      const response = await request(app).get("/api/health").expect(200);

      expect(response.body).toHaveProperty("status");
      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("version");
      expect(response.body).toHaveProperty("uptime");
      expect(response.body).toHaveProperty("memory");
      expect(response.body).toHaveProperty("database");
      expect(response.body).toHaveProperty("redis");
      expect(response.body).toHaveProperty("node");
    });
  });

  describe("GET /api/metrics", () => {
    it("should return system metrics", async () => {
      const response = await request(app).get("/api/metrics").expect(200);

      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("database");
      expect(response.body).toHaveProperty("system");
      expect(response.body).toHaveProperty("performance");
      expect(response.body).toHaveProperty("errors");
      expect(response.body).toHaveProperty("websockets");
      expect(response.body).toHaveProperty("node");
    });
  });

  describe("GET /api/ready", () => {
    it("should return readiness status", async () => {
      const response = await request(app).get("/api/ready").expect(200);

      expect(response.body).toHaveProperty("status", "ready");
      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("services");
    });
  });

  describe("GET /api/live", () => {
    it("should return liveness status", async () => {
      const response = await request(app).get("/api/live").expect(200);

      expect(response.body).toHaveProperty("status", "alive");
      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("uptime");
    });
  });

  describe("GET /api/performance", () => {
    it("should return performance metrics", async () => {
      const response = await request(app).get("/api/performance").expect(200);

      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("timeRange");
      expect(response.body).toHaveProperty("realTime");
      expect(response.body).toHaveProperty("performance");
    });

    it("should accept hours parameter", async () => {
      const response = await request(app)
        .get("/api/performance?hours=24")
        .expect(200);

      expect(response.body.timeRange).toBe("24 hour(s)");
    });

    it("should accept type parameter", async () => {
      const response = await request(app)
        .get("/api/performance?type=database")
        .expect(200);

      expect(response.body).toHaveProperty("typeMetrics");
    });
  });

  describe("GET /api/errors", () => {
    it("should return error logs", async () => {
      const response = await request(app).get("/api/errors").expect(200);

      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("errors");
      expect(response.body).toHaveProperty("stats");
      expect(response.body).toHaveProperty("trends");
    });

    it("should accept limit parameter", async () => {
      const response = await request(app)
        .get("/api/errors?limit=10")
        .expect(200);

      expect(Array.isArray(response.body.errors)).toBe(true);
    });
  });

  describe("GET /api/websocket-metrics", () => {
    it("should return WebSocket metrics", async () => {
      const response = await request(app)
        .get("/api/websocket-metrics")
        .expect(200);

      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("timeRange");
      expect(response.body).toHaveProperty("connections");
      expect(response.body).toHaveProperty("realTime");
      expect(response.body).toHaveProperty("events");
      expect(response.body).toHaveProperty("recentMetrics");
    });
  });

  describe("GET /api/database-performance", () => {
    it("should return database performance metrics", async () => {
      const response = await request(app)
        .get("/api/database-performance")
        .expect(200);

      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("timeRange");
      expect(response.body).toHaveProperty("operations");
      expect(response.body).toHaveProperty("slowQueries");
      expect(response.body).toHaveProperty("averageResponseTime");
      expect(response.body).toHaveProperty("successRate");
    });
  });

  describe("GET /api/monitoring-dashboard", () => {
    it("should return comprehensive monitoring dashboard", async () => {
      const response = await request(app)
        .get("/api/monitoring-dashboard")
        .expect(200);

      expect(response.body).toHaveProperty("timestamp");
      expect(response.body).toHaveProperty("timeRange");
      expect(response.body).toHaveProperty("healthStatus");
      expect(response.body).toHaveProperty("healthChecks");
      expect(response.body).toHaveProperty("alerts");
      expect(response.body).toHaveProperty("overview");
      expect(response.body).toHaveProperty("performance");
      expect(response.body).toHaveProperty("errors");

      // Verify overview structure
      expect(response.body.overview).toHaveProperty("uptime");
      expect(response.body.overview).toHaveProperty("requests");
      expect(response.body.overview).toHaveProperty("database");
      expect(response.body.overview).toHaveProperty("websockets");
      expect(response.body.overview).toHaveProperty("system");

      // Verify health checks
      expect(response.body.healthChecks).toHaveProperty("database");
      expect(response.body.healthChecks).toHaveProperty("redis");
      expect(response.body.healthChecks).toHaveProperty("memory");
      expect(response.body.healthChecks).toHaveProperty("errors");
      expect(response.body.healthChecks).toHaveProperty("performance");
    });

    it("should accept hours parameter", async () => {
      const response = await request(app)
        .get("/api/monitoring-dashboard?hours=6")
        .expect(200);

      expect(response.body.timeRange).toBe("6 hour(s)");
    });
  });

  describe("Error handling", () => {
    it("should handle invalid endpoints gracefully", async () => {
      const response = await request(app)
        .get("/api/nonexistent-endpoint")
        .expect(404);

      expect(response.body).toHaveProperty("error");
    });
  });
});

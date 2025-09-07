import request from "supertest";
import { app } from "../index";

describe("API Integration Tests", () => {
  describe("Health and Metrics Endpoints", () => {
    it("should return health status", async () => {
      const response = await request(app).get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body.status).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.database).toBeDefined();
      expect(response.body.uptime).toBeDefined();
      expect(response.body.memory).toBeDefined();
    });

    it("should return system metrics", async () => {
      const response = await request(app).get("/api/metrics");

      expect(response.status).toBe(200);
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.system).toBeDefined();

      // Node info might not be available if there's a partial error
      if (response.body.status !== "partial") {
        expect(response.body.node).toBeDefined();
      }
    });

    it("should return readiness status", async () => {
      const response = await request(app).get("/api/ready");

      expect([200, 503]).toContain(response.status);
      expect(response.body.status).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
    });

    it("should return liveness status", async () => {
      const response = await request(app).get("/api/live");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("alive");
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.uptime).toBeDefined();
    });
  });

  describe("API Root Endpoint", () => {
    it("should return API information", async () => {
      const response = await request(app).get("/");

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Pizza Polling API Server");
      expect(response.body.version).toBeDefined();
      expect(response.body.endpoints).toBeDefined();
      expect(response.body.endpoints.health).toBe("/api/health");
      expect(response.body.endpoints.metrics).toBe("/api/metrics");
      expect(response.body.endpoints.polls).toBe("/api/polls");
    });
  });

  describe("Error Handling", () => {
    it("should return 404 for non-existent routes", async () => {
      const response = await request(app).get("/api/non-existent");

      expect(response.status).toBe(404);
      expect(response.body.error).toBeDefined();
      expect(response.body.error.message).toContain(
        "Route /api/non-existent not found"
      );
    });

    it("should handle validation errors properly", async () => {
      const response = await request(app).post("/api/polls").send({
        title: "", // Invalid: empty title
        options: [], // Invalid: no options
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
      expect(response.body.error.message).toBe("Validation Error");
      expect(response.body.error.details).toBeDefined();
      expect(Array.isArray(response.body.error.details)).toBe(true);
    });
  });
});

import request from "supertest";
import { app } from "../index";

// Mock the database service to avoid actual database connections in tests
jest.mock("../services/database.service", () => ({
  databaseService: {
    initialize: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue(true),
    cleanup: jest.fn().mockResolvedValue(undefined),
  },
}));

describe("Server Setup", () => {
  describe("Basic Routes", () => {
    it("should respond to root route", async () => {
      const response = await request(app).get("/");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        message: "Pizza Polling API Server",
        version: "1.0.0",
        endpoints: {
          health: "/api/health",
          metrics: "/api/metrics",
          polls: "/api/polls",
        },
      });
    });

    it("should respond to health check", async () => {
      const response = await request(app).get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("status");
      expect(response.body).toHaveProperty("database");
      expect(response.body).toHaveProperty("timestamp");
    });
  });

  describe("Error Handling", () => {
    it("should handle 404 for unknown routes", async () => {
      const response = await request(app).get("/api/unknown-route");

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toHaveProperty("message");
      expect(response.body.error.message).toContain("not found");
    });
  });

  describe("Security Middleware", () => {
    it("should include security headers", async () => {
      const response = await request(app).get("/");

      // Check for helmet security headers
      expect(response.headers).toHaveProperty("x-content-type-options");
      expect(response.headers).toHaveProperty("x-frame-options");
    });

    it("should handle CORS properly", async () => {
      const response = await request(app)
        .get("/")
        .set("Origin", "http://localhost:5173");

      expect(response.headers).toHaveProperty("access-control-allow-origin");
    });
  });
});

import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";

// Mock the database service
jest.mock("../services/database.service");
const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("Metrics Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/health", () => {
    it("should return healthy status when database is connected", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(true);

      const response = await request(app).get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("healthy");
      expect(response.body.database.status).toBe("connected");
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.uptime).toBeDefined();
      expect(response.body.memory).toBeDefined();
    });

    it("should return degraded status when database is disconnected", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(false);

      const response = await request(app).get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("degraded");
      expect(response.body.database.status).toBe("disconnected");
    });
  });

  describe("GET /api/metrics", () => {
    it("should return system metrics", async () => {
      mockDatabaseService.getAllPolls.mockResolvedValue([
        {
          id: "poll-1",
          title: "Test Poll",
          description: "Test",
          options: [],
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "poll-2",
          title: "Test Poll 2",
          description: "Test",
          options: [],
          isActive: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(5);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(3);

      const response = await request(app).get("/api/metrics");

      expect(response.status).toBe(200);
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.database).toBeDefined();
      expect(response.body.database.polls.total).toBe(2);
      expect(response.body.database.polls.active).toBe(1);
      expect(response.body.database.polls.inactive).toBe(1);
      expect(response.body.system).toBeDefined();
      expect(response.body.node).toBeDefined();
    });

    it("should handle metrics collection errors gracefully", async () => {
      mockDatabaseService.getAllPolls.mockRejectedValue(
        new Error("Database error")
      );

      const response = await request(app).get("/api/metrics");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("partial");
      expect(response.body.error).toBe("Some metrics unavailable");
    });
  });

  describe("GET /api/ready", () => {
    it("should return ready status when database is healthy", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(true);

      const response = await request(app).get("/api/ready");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("ready");
    });

    it("should return not ready status when database is unhealthy", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(false);

      const response = await request(app).get("/api/ready");

      expect(response.status).toBe(503);
      expect(response.body.status).toBe("not ready");
      expect(response.body.reason).toContain("Database connection unavailable");
    });
  });

  describe("GET /api/live", () => {
    it("should return alive status", async () => {
      const response = await request(app).get("/api/live");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("alive");
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.uptime).toBeDefined();
    });
  });
});

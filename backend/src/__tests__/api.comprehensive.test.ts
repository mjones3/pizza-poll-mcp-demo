import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";
import { redisService } from "../services/redis.service";

// Mock services
jest.mock("../services/database.service");
jest.mock("../services/redis.service");

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;
const mockRedisService = redisService as jest.Mocked<typeof redisService>;

describe("API Endpoints - Comprehensive Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Health Check Endpoint", () => {
    it("should return health status", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(true);
      mockRedisService.isHealthy.mockReturnValue(true);

      const response = await request(app).get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: "ok",
        timestamp: expect.any(String),
        uptime: expect.any(Number),
        database: "connected",
        redis: "connected",
      });
    });

    it("should return unhealthy status when database is down", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(false);
      mockRedisService.isHealthy.mockReturnValue(true);

      const response = await request(app).get("/api/health");

      expect(response.status).toBe(503);
      expect(response.body.database).toBe("disconnected");
    });

    it("should return unhealthy status when redis is down", async () => {
      mockDatabaseService.healthCheck.mockResolvedValue(true);
      mockRedisService.isHealthy.mockReturnValue(false);

      const response = await request(app).get("/api/health");

      expect(response.status).toBe(503);
      expect(response.body.redis).toBe("disconnected");
    });
  });

  describe("Metrics Endpoint", () => {
    it("should return system metrics", async () => {
      mockDatabaseService.getMetrics.mockResolvedValue({
        totalPolls: 5,
        totalVotes: 25,
        activeSessions: 3,
      });

      const response = await request(app).get("/api/metrics");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        data: {
          totalPolls: 5,
          totalVotes: 25,
          activeSessions: 3,
          uptime: expect.any(Number),
          memory: expect.any(Object),
        },
      });
    });
  });
});
  describe("Poll CRUD Operations", () => {
    const mockPoll = {
      id: "test-poll-id",
      title: "Test Poll",
      description: "Test Description",
      options: [
        { id: "option1", text: "Option 1", icon: "🍕" },
        { id: "option2", text: "Option 2", icon: "🍕" },
      ],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    describe("GET /api/polls", () => {
      it("should return paginated polls", async () => {
        mockDatabaseService.getAllPolls.mockResolvedValue([mockPoll]);
        mockDatabaseService.getVoteCountsByOption.mockResolvedValue({});
        mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(0);

        const response = await request(app).get("/api/polls");

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveLength(1);
        expect(response.body.pagination).toBeDefined();
      });

      it("should handle pagination parameters", async () => {
        mockDatabaseService.getAllPolls.mockResolvedValue([]);
        mockDatabaseService.getVoteCountsByOption.mockResolvedValue({});
        mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(0);

        const response = await request(app)
          .get("/api/polls")
          .query({ page: 2, limit: 5 });

        expect(response.status).toBe(200);
        expect(mockDatabaseService.getAllPolls).toHaveBeenCalledWith(5, 5);
      });

      it("should handle database errors", async () => {
        mockDatabaseService.getAllPolls.mockRejectedValue(new Error("Database error"));

        const response = await request(app).get("/api/polls");

        expect(response.status).toBe(500);
        expect(response.body.error).toBeDefined();
      });
    });

    describe("GET /api/polls/:id", () => {
      it("should return specific poll with stats", async () => {
        const pollWithStats = {
          ...mockPoll,
          voteCounts: { option1: 5, option2: 3 },
          totalVotes: 8,
          activeSessionCount: 2,
        };

        mockDatabaseService.getPollWithStats.mockResolvedValue(pollWithStats);

        const response = await request(app).get("/api/polls/test-poll-id");

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.activeParticipants).toBe(2);
      });

      it("should return 404 for non-existent poll", async () => {
        mockDatabaseService.getPollWithStats.mockResolvedValue(null);

        const response = await request(app).get("/api/polls/non-existent");

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("NOT_FOUND");
      });

      it("should handle invalid poll ID format", async () => {
        const response = await request(app).get("/api/polls/invalid-id-format");

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("VALIDATION_ERROR");
      });
    });

    describe("POST /api/polls", () => {
      it("should create poll with valid data", async () => {
        mockDatabaseService.createPoll.mockResolvedValue(mockPoll);

        const pollData = {
          title: "Test Poll",
          description: "Test Description",
          options: [
            { id: "option1", text: "Option 1", icon: "🍕" },
            { id: "option2", text: "Option 2", icon: "🍕" },
          ],
        };

        const response = await request(app)
          .post("/api/polls")
          .send(pollData);

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(mockDatabaseService.createPoll).toHaveBeenCalledWith(
          expect.objectContaining(pollData)
        );
      });

      it("should validate required fields", async () => {
        const response = await request(app)
          .post("/api/polls")
          .send({
            title: "",
            options: [],
          });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("VALIDATION_ERROR");
      });

      it("should validate minimum options", async () => {
        const response = await request(app)
          .post("/api/polls")
          .send({
            title: "Test Poll",
            options: [{ id: "option1", text: "Option 1", icon: "🍕" }],
          });

        expect(response.status).toBe(400);
        expect(response.body.error.message).toContain("at least 2 options");
      });

      it("should validate unique option IDs", async () => {
        const response = await request(app)
          .post("/api/polls")
          .send({
            title: "Test Poll",
            options: [
              { id: "same-id", text: "Option 1", icon: "🍕" },
              { id: "same-id", text: "Option 2", icon: "🍕" },
            ],
          });

        expect(response.status).toBe(400);
        expect(response.body.error.message).toContain("Option IDs must be unique");
      });

      it("should handle database creation errors", async () => {
        mockDatabaseService.createPoll.mockRejectedValue(new Error("Creation failed"));

        const response = await request(app)
          .post("/api/polls")
          .send({
            title: "Test Poll",
            options: [
              { id: "option1", text: "Option 1", icon: "🍕" },
              { id: "option2", text: "Option 2", icon: "🍕" },
            ],
          });

        expect(response.status).toBe(500);
        expect(response.body.error).toBeDefined();
      });
    });

    describe("PUT /api/polls/:id", () => {
      it("should update existing poll", async () => {
        const updatedPoll = { ...mockPoll, title: "Updated Title" };
        
        mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
        mockDatabaseService.updatePoll.mockResolvedValue(updatedPoll);
        mockDatabaseService.getVoteCountsByOption.mockResolvedValue({});
        mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(0);

        const response = await request(app)
          .put("/api/polls/test-poll-id")
          .send({ title: "Updated Title" });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.title).toBe("Updated Title");
      });

      it("should return 404 for non-existent poll", async () => {
        mockDatabaseService.getPoll.mockResolvedValue(null);

        const response = await request(app)
          .put("/api/polls/non-existent")
          .send({ title: "Updated Title" });

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("NOT_FOUND");
      });

      it("should validate update data", async () => {
        mockDatabaseService.getPoll.mockResolvedValue(mockPoll);

        const response = await request(app)
          .put("/api/polls/test-poll-id")
          .send({ title: "" });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("VALIDATION_ERROR");
      });
    });

    describe("DELETE /api/polls/:id", () => {
      it("should delete existing poll", async () => {
        mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
        mockDatabaseService.deletePoll.mockResolvedValue(mockPoll);

        const response = await request(app).delete("/api/polls/test-poll-id");

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toContain("deleted successfully");
      });

      it("should return 404 for non-existent poll", async () => {
        mockDatabaseService.getPoll.mockResolvedValue(null);

        const response = await request(app).delete("/api/polls/non-existent");

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("NOT_FOUND");
      });
    });
  });

  describe("Vote Operations", () => {
    describe("POST /api/polls/:id/vote", () => {
      it("should submit vote successfully", async () => {
        const mockVote = {
          id: "vote-id",
          pollId: "test-poll-id",
          sessionId: "session-id",
          optionId: "option1",
          votedAt: new Date(),
        };

        mockDatabaseService.getPoll.mockResolvedValue({
          id: "test-poll-id",
          isActive: true,
          options: [{ id: "option1", text: "Option 1", icon: "🍕" }],
        });
        mockDatabaseService.castVote.mockResolvedValue(mockVote);
        mockDatabaseService.getVoteCountsByOption.mockResolvedValue({ option1: 1 });
        mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);

        const response = await request(app)
          .post("/api/polls/test-poll-id/vote")
          .send({ optionId: "option1", sessionId: "session-id" });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.vote.optionId).toBe("option1");
      });

      it("should return 404 for non-existent poll", async () => {
        mockDatabaseService.getPoll.mockResolvedValue(null);

        const response = await request(app)
          .post("/api/polls/non-existent/vote")
          .send({ optionId: "option1", sessionId: "session-id" });

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("NOT_FOUND");
      });

      it("should return 400 for inactive poll", async () => {
        mockDatabaseService.getPoll.mockResolvedValue({
          id: "test-poll-id",
          isActive: false,
          options: [],
        });

        const response = await request(app)
          .post("/api/polls/test-poll-id/vote")
          .send({ optionId: "option1", sessionId: "session-id" });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("POLL_INACTIVE");
      });

      it("should validate vote data", async () => {
        const response = await request(app)
          .post("/api/polls/test-poll-id/vote")
          .send({ optionId: "", sessionId: "" });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("VALIDATION_ERROR");
      });
    });

    describe("GET /api/polls/:id/results", () => {
      it("should return poll results", async () => {
        const mockResults = {
          pollId: "test-poll-id",
          totalVotes: 10,
          options: [
            { id: "option1", text: "Option 1", votes: 6, percentage: 60 },
            { id: "option2", text: "Option 2", votes: 4, percentage: 40 },
          ],
        };

        mockDatabaseService.getPollResults.mockResolvedValue(mockResults);

        const response = await request(app).get("/api/polls/test-poll-id/results");

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.totalVotes).toBe(10);
      });

      it("should return 404 for non-existent poll", async () => {
        mockDatabaseService.getPollResults.mockResolvedValue(null);

        const response = await request(app).get("/api/polls/non-existent/results");

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("NOT_FOUND");
      });
    });
  });

  describe("Error Handling", () => {
    it("should handle malformed JSON", async () => {
      const response = await request(app)
        .post("/api/polls")
        .set("Content-Type", "application/json")
        .send("{ invalid json }");

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it("should handle missing Content-Type", async () => {
      const response = await request(app)
        .post("/api/polls")
        .send("title=Test");

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it("should handle request timeout", async () => {
      mockDatabaseService.getAllPolls.mockImplementation(
        () => new Promise(resolve => setTimeout(resolve, 35000))
      );

      const response = await request(app)
        .get("/api/polls")
        .timeout(1000);

      expect(response.status).toBe(408);
    }, 10000);
  });

  describe("Rate Limiting", () => {
    it("should enforce rate limits", async () => {
      mockDatabaseService.getAllPolls.mockResolvedValue([]);
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({});
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(0);

      // Make multiple requests quickly
      const requests = Array(101).fill(null).map(() => 
        request(app).get("/api/polls")
      );

      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(r => r.status === 429);

      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });

  describe("CORS", () => {
    it("should handle CORS preflight requests", async () => {
      const response = await request(app)
        .options("/api/polls")
        .set("Origin", "http://localhost:5173")
        .set("Access-Control-Request-Method", "GET");

      expect(response.status).toBe(204);
      expect(response.headers["access-control-allow-origin"]).toBeDefined();
    });

    it("should reject requests from unauthorized origins", async () => {
      const response = await request(app)
        .get("/api/polls")
        .set("Origin", "http://malicious-site.com");

      expect(response.headers["access-control-allow-origin"]).not.toBe("http://malicious-site.com");
    });
  });
});
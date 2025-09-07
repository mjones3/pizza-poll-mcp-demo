import request from "supertest";
import { app } from "../../index";
import { databaseService } from "../../services/database.service";
import { redisService } from "../../services/redis.service";
import { serviceLocator } from "../../services/service-locator";

// Mock services
jest.mock("../../services/database.service");
jest.mock("../../services/redis.service");
jest.mock("../../services/service-locator");

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;
const mockRedisService = redisService as jest.Mocked<typeof redisService>;
const mockServiceLocator = serviceLocator as jest.Mocked<typeof serviceLocator>;

// Mock WebSocket service
const mockWebSocketService = {
  getConnectedParticipants: jest.fn(),
  getSessionInfo: jest.fn(),
};

describe("SessionController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockServiceLocator.getWebSocketService.mockReturnValue(
      mockWebSocketService as any
    );
  });

  describe("GET /api/sessions", () => {
    const mockPoll = {
      id: "poll-123",
      title: "Test Poll",
      description: "Test Description",
      options: [],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockSessions = [
      {
        id: "session-1",
        pollId: "poll-123",
        connectedAt: new Date("2024-01-01T10:00:00Z"),
        lastSeen: new Date("2024-01-01T10:05:00Z"),
      },
      {
        id: "session-2",
        pollId: "poll-123",
        connectedAt: new Date("2024-01-01T10:01:00Z"),
        lastSeen: new Date("2024-01-01T10:06:00Z"),
      },
    ];

    it("should get active sessions for a poll from Redis", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockRedisService.getActiveSessions.mockResolvedValue(mockSessions);

      const response = await request(app)
        .get("/api/sessions")
        .query({ pollId: "poll-123" });

      expect(response.status).toBe(200);
      expect(response.body.sessions).toHaveLength(2);
      expect(response.body.metadata.source).toBe("redis");
      expect(response.body.pagination.total).toBe(2);
    });

    it("should get active sessions for a poll from database when Redis is unavailable", async () => {
      const dbSessions = mockSessions.map((session) => ({
        ...session,
        connectedAt: session.connectedAt,
        lastSeen: session.lastSeen,
      }));

      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockRedisService.isHealthy.mockReturnValue(false);
      mockDatabaseService.getActiveSessionsForPoll.mockResolvedValue(
        dbSessions as any
      );

      const response = await request(app)
        .get("/api/sessions")
        .query({ pollId: "poll-123" });

      expect(response.status).toBe(200);
      expect(response.body.sessions).toHaveLength(2);
      expect(response.body.metadata.source).toBe("database");
    });

    it("should return 400 when pollId is missing", async () => {
      const response = await request(app).get("/api/sessions");

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("MISSING_POLL_ID");
    });

    it("should return 404 when poll is not found", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(null);

      const response = await request(app)
        .get("/api/sessions")
        .query({ pollId: "non-existent" });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("POLL_NOT_FOUND");
    });

    it("should handle pagination", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockRedisService.getActiveSessions.mockResolvedValue(mockSessions);

      const response = await request(app)
        .get("/api/sessions")
        .query({ pollId: "poll-123", limit: "1", offset: "1" });

      expect(response.status).toBe(200);
      expect(response.body.sessions).toHaveLength(1);
      expect(response.body.pagination.limit).toBe(1);
      expect(response.body.pagination.offset).toBe(1);
      expect(response.body.pagination.hasMore).toBe(false);
    });
  });

  describe("GET /api/sessions/stats", () => {
    const mockPoll = {
      id: "poll-123",
      title: "Test Poll",
      description: "Test Description",
      options: [],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockDbSessions = [
      {
        connectedAt: new Date("2024-01-01T10:00:00Z"),
        lastSeen: new Date("2024-01-01T10:05:00Z"),
      },
      {
        connectedAt: new Date("2024-01-01T10:01:00Z"),
        lastSeen: new Date("2024-01-01T10:03:00Z"),
      },
    ];

    beforeEach(() => {
      mockDatabaseService.client = {
        session: {
          findMany: jest.fn().mockResolvedValue(mockDbSessions),
        },
      } as any;
    });

    it("should get session statistics for a poll", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockRedisService.getActiveSessionCount.mockResolvedValue(5);
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(10);
      mockWebSocketService.getConnectedParticipants.mockResolvedValue(3);

      const response = await request(app)
        .get("/api/sessions/stats")
        .query({ pollId: "poll-123" });

      expect(response.status).toBe(200);
      expect(response.body.statistics.activeSessions).toBe(5);
      expect(response.body.statistics.totalVotes).toBe(10);
      expect(response.body.statistics.connectedParticipants).toBe(3);
      expect(response.body.statistics.totalHistoricalSessions).toBe(2);
      expect(response.body.statistics.sessionDurations).toBeDefined();
    });

    it("should fallback to database when Redis is unavailable", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockRedisService.isHealthy.mockReturnValue(false);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(3);
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(10);
      mockWebSocketService.getConnectedParticipants.mockResolvedValue(2);

      const response = await request(app)
        .get("/api/sessions/stats")
        .query({ pollId: "poll-123" });

      expect(response.status).toBe(200);
      expect(response.body.statistics.activeSessions).toBe(3);
      expect(mockDatabaseService.getActiveSessionCount).toHaveBeenCalledWith(
        "poll-123",
        5
      );
    });

    it("should return 400 when pollId is missing", async () => {
      const response = await request(app).get("/api/sessions/stats");

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("MISSING_POLL_ID");
    });

    it("should return 404 when poll is not found", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(null);

      const response = await request(app)
        .get("/api/sessions/stats")
        .query({ pollId: "non-existent" });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("POLL_NOT_FOUND");
    });
  });

  describe("GET /api/sessions/:sessionId", () => {
    const mockSession = {
      id: "session-123",
      pollId: "poll-456",
      connectedAt: new Date("2024-01-01T10:00:00Z"),
      lastSeen: new Date("2024-01-01T10:05:00Z"),
    };

    const mockPoll = {
      id: "poll-456",
      title: "Test Poll",
      isActive: true,
    };

    const mockVote = {
      optionId: "option-1",
      votedAt: new Date("2024-01-01T10:02:00Z"),
    };

    it("should get session information", async () => {
      mockWebSocketService.getSessionInfo.mockResolvedValue(mockSession);
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll as any);
      mockDatabaseService.getUserVote.mockResolvedValue(mockVote as any);

      const response = await request(app).get("/api/sessions/session-123");

      expect(response.status).toBe(200);
      expect(response.body.session.id).toBe("session-123");
      expect(response.body.poll.title).toBe("Test Poll");
      expect(response.body.vote.optionId).toBe("option-1");
      expect(response.body.session.duration).toBe(300); // 5 minutes in seconds
    });

    it("should return 404 when session is not found", async () => {
      mockWebSocketService.getSessionInfo.mockResolvedValue(null);

      const response = await request(app).get("/api/sessions/non-existent");

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("SESSION_NOT_FOUND");
    });

    it("should handle session without vote", async () => {
      mockWebSocketService.getSessionInfo.mockResolvedValue(mockSession);
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll as any);
      mockDatabaseService.getUserVote.mockResolvedValue(null);

      const response = await request(app).get("/api/sessions/session-123");

      expect(response.status).toBe(200);
      expect(response.body.vote).toBeNull();
    });
  });

  describe("POST /api/sessions/cleanup", () => {
    it("should cleanup inactive sessions", async () => {
      const mockPolls = [
        { id: "poll-1", title: "Poll 1" },
        { id: "poll-2", title: "Poll 2" },
      ];

      mockDatabaseService.cleanupInactiveSessions.mockResolvedValue(5);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockDatabaseService.getAllPolls.mockResolvedValue(mockPolls as any);
      mockRedisService.cleanupExpiredSessions
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1);

      const response = await request(app)
        .post("/api/sessions/cleanup")
        .send({ timeoutMinutes: 30 });

      expect(response.status).toBe(200);
      expect(response.body.cleanup.database.sessionsRemoved).toBe(5);
      expect(response.body.cleanup.redis.sessionsRemoved).toBe(3);
      expect(response.body.cleanup.redis.enabled).toBe(true);
    });

    it("should cleanup without Redis when unavailable", async () => {
      mockDatabaseService.cleanupInactiveSessions.mockResolvedValue(3);
      mockRedisService.isHealthy.mockReturnValue(false);

      const response = await request(app)
        .post("/api/sessions/cleanup")
        .send({ timeoutMinutes: 60 });

      expect(response.status).toBe(200);
      expect(response.body.cleanup.database.sessionsRemoved).toBe(3);
      expect(response.body.cleanup.redis.sessionsRemoved).toBe(0);
      expect(response.body.cleanup.redis.enabled).toBe(false);
    });

    it("should use default timeout when not provided", async () => {
      mockDatabaseService.cleanupInactiveSessions.mockResolvedValue(2);
      mockRedisService.isHealthy.mockReturnValue(false);

      const response = await request(app)
        .post("/api/sessions/cleanup")
        .send({});

      expect(response.status).toBe(200);
      expect(mockDatabaseService.cleanupInactiveSessions).toHaveBeenCalledWith(
        30
      );
    });
  });

  describe("GET /api/sessions/all", () => {
    const mockPolls = [
      {
        id: "poll-1",
        title: "Poll 1",
        isActive: true,
      },
      {
        id: "poll-2",
        title: "Poll 2",
        isActive: false,
      },
    ];

    const mockSessions1 = [
      {
        id: "session-1",
        pollId: "poll-1",
        connectedAt: new Date("2024-01-01T10:00:00Z"),
        lastSeen: new Date("2024-01-01T10:05:00Z"),
      },
    ];

    const mockSessions2 = [
      {
        id: "session-2",
        pollId: "poll-2",
        connectedAt: new Date("2024-01-01T10:01:00Z"),
        lastSeen: new Date("2024-01-01T10:04:00Z"),
      },
    ];

    it("should get all active sessions across polls", async () => {
      mockDatabaseService.getAllPolls.mockResolvedValue(mockPolls as any);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockRedisService.getActiveSessions
        .mockResolvedValueOnce(mockSessions1)
        .mockResolvedValueOnce(mockSessions2);

      const response = await request(app).get("/api/sessions/all");

      expect(response.status).toBe(200);
      expect(response.body.sessions).toHaveLength(2);
      expect(response.body.sessions[0].poll.title).toBe("Poll 1");
      expect(response.body.summary.totalActiveSessions).toBe(2);
      expect(response.body.summary.totalPolls).toBe(2);
      expect(response.body.summary.activePolls).toBe(1);
    });

    it("should handle pagination for all sessions", async () => {
      mockDatabaseService.getAllPolls.mockResolvedValue(mockPolls as any);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockRedisService.getActiveSessions
        .mockResolvedValueOnce(mockSessions1)
        .mockResolvedValueOnce(mockSessions2);

      const response = await request(app)
        .get("/api/sessions/all")
        .query({ limit: "1", offset: "1" });

      expect(response.status).toBe(200);
      expect(response.body.sessions).toHaveLength(1);
      expect(response.body.pagination.hasMore).toBe(false);
    });

    it("should fallback to database when Redis is unavailable", async () => {
      const dbSessions1 = mockSessions1.map((s) => ({ ...s }));
      const dbSessions2 = mockSessions2.map((s) => ({ ...s }));

      mockDatabaseService.getAllPolls.mockResolvedValue(mockPolls as any);
      mockRedisService.isHealthy.mockReturnValue(false);
      mockDatabaseService.getActiveSessionsForPoll
        .mockResolvedValueOnce(dbSessions1 as any)
        .mockResolvedValueOnce(dbSessions2 as any);

      const response = await request(app).get("/api/sessions/all");

      expect(response.status).toBe(200);
      expect(response.body.sessions).toHaveLength(2);
      expect(
        mockDatabaseService.getActiveSessionsForPoll
      ).toHaveBeenCalledTimes(2);
    });
  });

  describe("error handling", () => {
    it("should handle database errors gracefully", async () => {
      mockDatabaseService.getPoll.mockRejectedValue(
        new Error("Database error")
      );

      const response = await request(app)
        .get("/api/sessions")
        .query({ pollId: "poll-123" });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe("INTERNAL_ERROR");
    });

    it("should handle Redis errors gracefully", async () => {
      const mockPoll = { id: "poll-123", title: "Test Poll" };
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll as any);
      mockRedisService.isHealthy.mockReturnValue(true);
      mockRedisService.getActiveSessions.mockRejectedValue(
        new Error("Redis error")
      );

      const response = await request(app)
        .get("/api/sessions")
        .query({ pollId: "poll-123" });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe("INTERNAL_ERROR");
    });
  });
});

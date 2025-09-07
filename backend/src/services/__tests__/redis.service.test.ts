import { RedisService, SessionData } from "../redis.service";

// Mock ioredis
jest.mock("ioredis", () => {
  return jest.fn().mockImplementation(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue(undefined),
    setex: jest.fn().mockResolvedValue("OK"),
    get: jest.fn().mockResolvedValue(null),
    del: jest.fn().mockResolvedValue(1),
    sadd: jest.fn().mockResolvedValue(1),
    srem: jest.fn().mockResolvedValue(1),
    smembers: jest.fn().mockResolvedValue([]),
    scard: jest.fn().mockResolvedValue(0),
    expire: jest.fn().mockResolvedValue(1),
    ping: jest.fn().mockResolvedValue("PONG"),
    on: jest.fn(),
  }));
});

// Mock config
jest.mock("../../utils/config", () => ({
  default: {
    REDIS_URL: "redis://localhost:6379",
  },
}));

describe("RedisService", () => {
  let redisService: RedisService;
  let mockRedisClient: any;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();

    // Create new instance for each test
    redisService = new RedisService();
    mockRedisClient = (redisService as any).client;
  });

  afterEach(async () => {
    await redisService.cleanup();
  });

  describe("initialization", () => {
    it("should initialize Redis connection", async () => {
      await redisService.initialize();
      expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);
    });

    it("should handle initialization errors", async () => {
      mockRedisClient.connect.mockRejectedValue(new Error("Connection failed"));

      await expect(redisService.initialize()).rejects.toThrow(
        "Connection failed"
      );
    });
  });

  describe("session management", () => {
    const mockSessionData: SessionData = {
      id: "session-123",
      pollId: "poll-456",
      connectedAt: new Date("2024-01-01T10:00:00Z"),
      lastSeen: new Date("2024-01-01T10:05:00Z"),
      socketId: "socket-789",
    };

    it("should store session data", async () => {
      await redisService.storeSession(mockSessionData, 3600);

      expect(mockRedisClient.setex).toHaveBeenCalledWith(
        "session:session-123",
        3600,
        JSON.stringify({
          ...mockSessionData,
          connectedAt: mockSessionData.connectedAt.toISOString(),
          lastSeen: mockSessionData.lastSeen.toISOString(),
        })
      );

      expect(mockRedisClient.sadd).toHaveBeenCalledWith(
        "poll:poll-456:participants",
        "session-123"
      );

      expect(mockRedisClient.expire).toHaveBeenCalledWith(
        "poll:poll-456:participants",
        3600
      );
    });

    it("should retrieve session data", async () => {
      const storedData = {
        ...mockSessionData,
        connectedAt: mockSessionData.connectedAt.toISOString(),
        lastSeen: mockSessionData.lastSeen.toISOString(),
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(storedData));

      const result = await redisService.getSession("session-123");

      expect(mockRedisClient.get).toHaveBeenCalledWith("session:session-123");
      expect(result).toEqual(mockSessionData);
    });

    it("should return null for non-existent session", async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await redisService.getSession("non-existent");

      expect(result).toBeNull();
    });

    it("should update session activity", async () => {
      const existingSession = {
        ...mockSessionData,
        connectedAt: mockSessionData.connectedAt.toISOString(),
        lastSeen: mockSessionData.lastSeen.toISOString(),
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(existingSession));

      await redisService.updateSessionActivity("session-123", 3600);

      expect(mockRedisClient.get).toHaveBeenCalledWith("session:session-123");
      expect(mockRedisClient.setex).toHaveBeenCalledWith(
        "session:session-123",
        3600,
        expect.stringContaining('"id":"session-123"')
      );
    });

    it("should remove session", async () => {
      const existingSession = {
        ...mockSessionData,
        connectedAt: mockSessionData.connectedAt.toISOString(),
        lastSeen: mockSessionData.lastSeen.toISOString(),
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(existingSession));

      await redisService.removeSession("session-123");

      expect(mockRedisClient.srem).toHaveBeenCalledWith(
        "poll:poll-456:participants",
        "session-123"
      );
      expect(mockRedisClient.del).toHaveBeenCalledWith("session:session-123");
    });

    it("should get active session count", async () => {
      mockRedisClient.scard.mockResolvedValue(5);

      const count = await redisService.getActiveSessionCount("poll-456");

      expect(mockRedisClient.scard).toHaveBeenCalledWith(
        "poll:poll-456:participants"
      );
      expect(count).toBe(5);
    });

    it("should get active sessions", async () => {
      const sessionIds = ["session-1", "session-2"];
      const session1Data = {
        id: "session-1",
        pollId: "poll-456",
        connectedAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
      };

      mockRedisClient.smembers.mockResolvedValue(sessionIds);
      mockRedisClient.get
        .mockResolvedValueOnce(JSON.stringify(session1Data))
        .mockResolvedValueOnce(null); // Second session doesn't exist

      const sessions = await redisService.getActiveSessions("poll-456");

      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).toBe("session-1");
    });

    it("should cleanup expired sessions", async () => {
      const sessionIds = ["session-1", "session-2", "session-3"];
      mockRedisClient.smembers.mockResolvedValue(sessionIds);

      // Mock that session-2 and session-3 are expired (return null)
      mockRedisClient.get
        .mockResolvedValueOnce(JSON.stringify({ id: "session-1" })) // exists
        .mockResolvedValueOnce(null) // expired
        .mockResolvedValueOnce(null); // expired

      const cleanedCount = await redisService.cleanupExpiredSessions(
        "poll-456"
      );

      expect(cleanedCount).toBe(2);
      expect(mockRedisClient.srem).toHaveBeenCalledWith(
        "poll:poll-456:participants",
        "session-2"
      );
      expect(mockRedisClient.srem).toHaveBeenCalledWith(
        "poll:poll-456:participants",
        "session-3"
      );
    });
  });

  describe("poll data caching", () => {
    const mockPollData = {
      id: "poll-123",
      title: "Test Poll",
      description: "Test Description",
      options: [{ id: "opt1", text: "Option 1" }],
      totalVotes: 10,
      isActive: true,
      updatedAt: new Date("2024-01-01T10:00:00Z"),
    };

    it("should cache poll data", async () => {
      await redisService.cachePollData(mockPollData, 300);

      expect(mockRedisClient.setex).toHaveBeenCalledWith(
        "poll:poll-123:data",
        300,
        JSON.stringify({
          ...mockPollData,
          updatedAt: mockPollData.updatedAt.toISOString(),
        })
      );
    });

    it("should retrieve cached poll data", async () => {
      const cachedData = {
        ...mockPollData,
        updatedAt: mockPollData.updatedAt.toISOString(),
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(cachedData));

      const result = await redisService.getCachedPollData("poll-123");

      expect(result).toEqual(mockPollData);
    });

    it("should invalidate poll cache", async () => {
      await redisService.invalidatePollCache("poll-123");

      expect(mockRedisClient.del).toHaveBeenCalledWith("poll:poll-123:data");
    });
  });

  describe("vote counting cache", () => {
    const mockVoteCounts = { option1: 5, option2: 3 };

    it("should cache vote counts", async () => {
      await redisService.cacheVoteCounts("poll-123", mockVoteCounts, 60);

      expect(mockRedisClient.setex).toHaveBeenCalledWith(
        "poll:poll-123:votes",
        60,
        JSON.stringify(mockVoteCounts)
      );
    });

    it("should retrieve cached vote counts", async () => {
      mockRedisClient.get.mockResolvedValue(JSON.stringify(mockVoteCounts));

      const result = await redisService.getCachedVoteCounts("poll-123");

      expect(result).toEqual(mockVoteCounts);
    });

    it("should invalidate vote counts cache", async () => {
      await redisService.invalidateVoteCounts("poll-123");

      expect(mockRedisClient.del).toHaveBeenCalledWith("poll:poll-123:votes");
    });
  });

  describe("health check", () => {
    it("should return true when Redis is healthy", async () => {
      mockRedisClient.ping.mockResolvedValue("PONG");

      const isHealthy = await redisService.healthCheck();

      expect(isHealthy).toBe(true);
      expect(mockRedisClient.ping).toHaveBeenCalledTimes(1);
    });

    it("should return false when Redis is unhealthy", async () => {
      mockRedisClient.ping.mockRejectedValue(new Error("Connection failed"));

      const isHealthy = await redisService.healthCheck();

      expect(isHealthy).toBe(false);
    });

    it("should check if Redis is healthy via isHealthy method", () => {
      // Initially not connected
      expect(redisService.isHealthy()).toBe(false);

      // Simulate connection event
      const connectHandler = mockRedisClient.on.mock.calls.find(
        (call: any) => call[0] === "connect"
      )?.[1];

      if (connectHandler) {
        connectHandler();
        expect(redisService.isHealthy()).toBe(true);
      }
    });
  });

  describe("batch operations", () => {
    it("should batch update sessions", async () => {
      const sessionUpdates = [
        { sessionId: "session-1", ttlSeconds: 3600 },
        { sessionId: "session-2", ttlSeconds: 1800 },
      ];

      const mockSession1 = {
        id: "session-1",
        pollId: "poll-1",
        connectedAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
      };

      const mockSession2 = {
        id: "session-2",
        pollId: "poll-2",
        connectedAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
      };

      mockRedisClient.get
        .mockResolvedValueOnce(JSON.stringify(mockSession1))
        .mockResolvedValueOnce(JSON.stringify(mockSession2));

      const mockPipeline = {
        setex: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      };

      mockRedisClient.pipeline = jest.fn().mockReturnValue(mockPipeline);

      await redisService.batchUpdateSessions(sessionUpdates);

      expect(mockRedisClient.pipeline).toHaveBeenCalledTimes(1);
      expect(mockPipeline.setex).toHaveBeenCalledTimes(2);
      expect(mockPipeline.exec).toHaveBeenCalledTimes(1);
    });
  });

  describe("error handling", () => {
    it("should handle Redis connection errors gracefully", async () => {
      mockRedisClient.setex.mockRejectedValue(new Error("Redis error"));

      const mockSessionData: SessionData = {
        id: "session-123",
        pollId: "poll-456",
        connectedAt: new Date(),
        lastSeen: new Date(),
      };

      await expect(redisService.storeSession(mockSessionData)).rejects.toThrow(
        "Redis error"
      );
    });

    it("should return empty array when getActiveSessions fails", async () => {
      mockRedisClient.smembers.mockRejectedValue(new Error("Redis error"));

      const sessions = await redisService.getActiveSessions("poll-456");

      expect(sessions).toEqual([]);
    });

    it("should return 0 when getActiveSessionCount fails", async () => {
      mockRedisClient.scard.mockRejectedValue(new Error("Redis error"));

      const count = await redisService.getActiveSessionCount("poll-456");

      expect(count).toBe(0);
    });
  });
});

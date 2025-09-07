// Mock the database utilities
const mockPrisma = {
  poll: {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findMany: jest.fn(),
  },
  vote: {
    upsert: jest.fn(),
    findMany: jest.fn(),
    groupBy: jest.fn(),
    count: jest.fn(),
  },
  session: {
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    deleteMany: jest.fn(),
  },
  $transaction: jest.fn(),
};

const mockConnectDatabase = jest.fn();
const mockDisconnectDatabase = jest.fn();
const mockCheckDatabaseHealth = jest.fn();

jest.mock("../../utils/database", () => ({
  prisma: mockPrisma,
  connectDatabase: mockConnectDatabase,
  disconnectDatabase: mockDisconnectDatabase,
  checkDatabaseHealth: mockCheckDatabaseHealth,
}));

import { DatabaseService } from "../database.service";

describe("DatabaseService", () => {
  let service: DatabaseService;

  beforeEach(() => {
    service = new DatabaseService();
    jest.clearAllMocks();
  });

  describe("Poll operations", () => {
    const mockPoll = {
      id: "poll-1",
      title: "Test Poll",
      description: "Test Description",
      options: [{ id: "option-1", text: "Option 1", icon: "🍕" }],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("should create a poll", async () => {
      mockPrisma.poll.create.mockResolvedValue(mockPoll);

      const result = await service.createPoll({
        title: "Test Poll",
        description: "Test Description",
        options: [{ id: "option-1", text: "Option 1", icon: "🍕" }],
      });

      expect(result).toEqual(mockPoll);
      expect(mockPrisma.poll.create).toHaveBeenCalledWith({
        data: {
          title: "Test Poll",
          description: "Test Description",
          options: [{ id: "option-1", text: "Option 1", icon: "🍕" }],
          isActive: true,
        },
      });
    });

    it("should get a poll by id", async () => {
      mockPrisma.poll.findUnique.mockResolvedValue(mockPoll);

      const result = await service.getPoll("poll-1");

      expect(result).toEqual(mockPoll);
      expect(mockPrisma.poll.findUnique).toHaveBeenCalledWith({
        where: { id: "poll-1" },
      });
    });

    it("should update a poll", async () => {
      const updatedPoll = { ...mockPoll, title: "Updated Poll" };
      mockPrisma.poll.update.mockResolvedValue(updatedPoll);

      const result = await service.updatePoll("poll-1", {
        title: "Updated Poll",
      });

      expect(result).toEqual(updatedPoll);
      expect(mockPrisma.poll.update).toHaveBeenCalledWith({
        where: { id: "poll-1" },
        data: { title: "Updated Poll" },
      });
    });
  });

  describe("Vote operations", () => {
    const mockVote = {
      id: "vote-1",
      pollId: "poll-1",
      sessionId: "session-1",
      optionId: "option-1",
      votedAt: new Date(),
    };

    it("should cast a vote", async () => {
      mockPrisma.vote.upsert.mockResolvedValue(mockVote);

      const result = await service.castVote({
        pollId: "poll-1",
        sessionId: "session-1",
        optionId: "option-1",
      });

      expect(result).toEqual(mockVote);
      expect(mockPrisma.vote.upsert).toHaveBeenCalledWith({
        where: {
          pollId_sessionId: {
            pollId: "poll-1",
            sessionId: "session-1",
          },
        },
        update: {
          optionId: "option-1",
          votedAt: expect.any(Date),
        },
        create: {
          pollId: "poll-1",
          sessionId: "session-1",
          optionId: "option-1",
        },
      });
    });

    it("should get vote counts by option", async () => {
      mockPrisma.vote.groupBy.mockResolvedValue([
        { optionId: "option-1", _count: { optionId: 5 } },
        { optionId: "option-2", _count: { optionId: 3 } },
      ]);

      const result = await service.getVoteCountsByOption("poll-1");

      expect(result).toEqual({
        "option-1": 5,
        "option-2": 3,
      });
    });

    it("should get total votes for poll", async () => {
      mockPrisma.vote.count.mockResolvedValue(8);

      const result = await service.getTotalVotesForPoll("poll-1");

      expect(result).toBe(8);
      expect(mockPrisma.vote.count).toHaveBeenCalledWith({
        where: { pollId: "poll-1" },
      });
    });
  });

  describe("Session operations", () => {
    const mockSession = {
      id: "session-1",
      pollId: "poll-1",
      connectedAt: new Date(),
      lastSeen: new Date(),
    };

    it("should create a session", async () => {
      mockPrisma.session.upsert.mockResolvedValue(mockSession);

      const result = await service.createSession({
        id: "session-1",
        pollId: "poll-1",
        connectedAt: new Date(),
        lastSeen: new Date(),
      });

      expect(result).toEqual(mockSession);
      expect(mockPrisma.session.upsert).toHaveBeenCalledWith({
        where: { id: "session-1" },
        update: { lastSeen: expect.any(Date) },
        create: {
          id: "session-1",
          pollId: "poll-1",
          connectedAt: expect.any(Date),
          lastSeen: expect.any(Date),
        },
      });
    });

    it("should get active session count", async () => {
      mockPrisma.session.count.mockResolvedValue(3);

      const result = await service.getActiveSessionCount("poll-1");

      expect(result).toBe(3);
      expect(mockPrisma.session.count).toHaveBeenCalledWith({
        where: {
          pollId: "poll-1",
          lastSeen: {
            gte: expect.any(Date),
          },
        },
      });
    });

    it("should cleanup inactive sessions", async () => {
      mockPrisma.session.deleteMany.mockResolvedValue({ count: 2 });

      const result = await service.cleanupInactiveSessions(30);

      expect(result).toBe(2);
      expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
        where: {
          lastSeen: {
            lt: expect.any(Date),
          },
        },
      });
    });
  });

  describe("Service lifecycle", () => {
    it("should initialize database connection", async () => {
      mockConnectDatabase.mockResolvedValue(undefined);

      await service.initialize();

      expect(mockConnectDatabase).toHaveBeenCalledTimes(1);
    });

    it("should cleanup database connection", async () => {
      mockDisconnectDatabase.mockResolvedValue(undefined);

      await service.cleanup();

      expect(mockDisconnectDatabase).toHaveBeenCalledTimes(1);
    });

    it("should check database health", async () => {
      mockCheckDatabaseHealth.mockResolvedValue(true);

      const result = await service.healthCheck();

      expect(result).toBe(true);
      expect(mockCheckDatabaseHealth).toHaveBeenCalledTimes(1);
    });
  });
});

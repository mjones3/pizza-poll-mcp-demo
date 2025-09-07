import { PrismaClient, Poll, Vote, Session } from "@prisma/client";
import {
  prisma,
  connectDatabase,
  disconnectDatabase,
  checkDatabaseHealth,
} from "../utils/database";

export class DatabaseService {
  public client: PrismaClient;

  constructor() {
    this.client = prisma;
  }

  /**
   * Initialize database connection
   */
  async initialize(): Promise<void> {
    await connectDatabase();
  }

  /**
   * Cleanup database connection
   */
  async cleanup(): Promise<void> {
    await disconnectDatabase();
  }

  /**
   * Check database health
   */
  async healthCheck(): Promise<boolean> {
    return checkDatabaseHealth();
  }

  // Poll operations
  async createPoll(data: {
    title: string;
    description?: string;
    options: any[];
    isActive?: boolean;
  }): Promise<Poll> {
    return this.client.poll.create({
      data: {
        title: data.title,
        description: data.description,
        options: data.options,
        isActive: data.isActive ?? true,
      },
    });
  }

  async getPoll(id: string): Promise<Poll | null> {
    return this.client.poll.findUnique({
      where: { id },
    });
  }

  async updatePoll(
    id: string,
    data: {
      title?: string;
      description?: string;
      options?: any[];
      isActive?: boolean;
    }
  ): Promise<Poll> {
    return this.client.poll.update({
      where: { id },
      data,
    });
  }

  async deletePoll(id: string): Promise<Poll> {
    return this.client.poll.delete({
      where: { id },
    });
  }

  async getAllPolls(): Promise<Poll[]> {
    return this.client.poll.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  // Vote operations
  async castVote(data: {
    pollId: string;
    sessionId: string;
    optionId: string;
  }): Promise<Vote> {
    return this.client.vote.upsert({
      where: {
        pollId_sessionId: {
          pollId: data.pollId,
          sessionId: data.sessionId,
        },
      },
      update: {
        optionId: data.optionId,
        votedAt: new Date(),
      },
      create: {
        pollId: data.pollId,
        sessionId: data.sessionId,
        optionId: data.optionId,
      },
    });
  }

  async getVotesForPoll(pollId: string): Promise<Vote[]> {
    return this.client.vote.findMany({
      where: { pollId },
      orderBy: { votedAt: "desc" },
    });
  }

  async getUserVote(pollId: string, sessionId: string): Promise<Vote | null> {
    return this.client.vote.findUnique({
      where: {
        pollId_sessionId: {
          pollId,
          sessionId,
        },
      },
    });
  }

  async getVoteCountsByOption(pollId: string): Promise<Record<string, number>> {
    const votes = await this.client.vote.groupBy({
      by: ["optionId"],
      where: { pollId },
      _count: {
        optionId: true,
      },
    });

    return votes.reduce((acc, vote) => {
      acc[vote.optionId] = vote._count.optionId;
      return acc;
    }, {} as Record<string, number>);
  }

  async getTotalVotesForPoll(pollId: string): Promise<number> {
    return this.client.vote.count({
      where: { pollId },
    });
  }

  // Session operations
  async createSession(data: {
    id: string;
    pollId: string;
    connectedAt: Date;
    lastSeen: Date;
  }): Promise<Session> {
    return this.client.session.upsert({
      where: { id: data.id },
      update: {
        lastSeen: data.lastSeen,
      },
      create: {
        id: data.id,
        pollId: data.pollId,
        connectedAt: data.connectedAt,
        lastSeen: data.lastSeen,
      },
    });
  }

  async updateSessionActivity(sessionId: string): Promise<Session> {
    return this.client.session.update({
      where: { id: sessionId },
      data: { lastSeen: new Date() },
    });
  }

  async updateSessionLastSeen(
    sessionId: string,
    lastSeen: Date
  ): Promise<Session> {
    return this.client.session.update({
      where: { id: sessionId },
      data: { lastSeen },
    });
  }

  async getPollById(pollId: string) {
    const poll = await this.getPoll(pollId);
    if (!poll) return null;

    const [voteCounts, totalVotes] = await Promise.all([
      this.getVoteCountsByOption(pollId),
      this.getTotalVotesForPoll(pollId),
    ]);

    // Transform poll options to include vote counts and percentages
    const optionsWithStats = (poll.options as any[]).map((option: any) => ({
      ...option,
      votes: voteCounts[option.id] || 0,
      percentage:
        totalVotes > 0
          ? Math.round(((voteCounts[option.id] || 0) / totalVotes) * 100)
          : 0,
    }));

    return {
      ...poll,
      options: optionsWithStats,
      totalVotes,
    };
  }

  async removeSession(sessionId: string): Promise<Session> {
    return this.client.session.delete({
      where: { id: sessionId },
    });
  }

  async getActiveSessionsForPoll(
    pollId: string,
    timeoutMinutes: number = 5
  ): Promise<Session[]> {
    const cutoffTime = new Date(Date.now() - timeoutMinutes * 60 * 1000);

    return this.client.session.findMany({
      where: {
        pollId,
        lastSeen: {
          gte: cutoffTime,
        },
      },
    });
  }

  async getActiveSessionCount(
    pollId: string,
    timeoutMinutes: number = 5
  ): Promise<number> {
    const cutoffTime = new Date(Date.now() - timeoutMinutes * 60 * 1000);

    return this.client.session.count({
      where: {
        pollId,
        lastSeen: {
          gte: cutoffTime,
        },
      },
    });
  }

  async cleanupInactiveSessions(timeoutMinutes: number = 30): Promise<number> {
    const cutoffTime = new Date(Date.now() - timeoutMinutes * 60 * 1000);

    const result = await this.client.session.deleteMany({
      where: {
        lastSeen: {
          lt: cutoffTime,
        },
      },
    });

    return result.count;
  }

  // Utility operations
  async getPollWithStats(pollId: string) {
    const poll = await this.getPoll(pollId);
    if (!poll) return null;

    const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
      this.getVoteCountsByOption(pollId),
      this.getTotalVotesForPoll(pollId),
      this.getActiveSessionCount(pollId),
    ]);

    return {
      ...poll,
      voteCounts,
      totalVotes,
      activeSessionCount,
    };
  }

  async transaction<T>(callback: (tx: any) => Promise<T>): Promise<T> {
    return this.client.$transaction(callback);
  }
}

// Export singleton instance
export const databaseService = new DatabaseService();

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
        options: JSON.stringify(data.options),
        isActive: data.isActive ?? true,
      },
    });
  }

  async getPoll(id: string): Promise<Poll | null> {
    const poll = await this.client.poll.findUnique({
      where: { id },
    });

    if (poll) {
      return {
        ...poll,
        options: JSON.parse(poll.options as string),
      };
    }

    return null;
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
    const updateData: any = {
      title: data.title,
      description: data.description,
      isActive: data.isActive,
    };

    if (data.options) {
      updateData.options = JSON.stringify(data.options);
    }

    return this.client.poll.update({
      where: { id },
      data: updateData,
    });
  }

  async deletePoll(id: string): Promise<Poll> {
    return this.client.poll.delete({
      where: { id },
    });
  }

  async getAllPolls(): Promise<Poll[]> {
    const polls = await this.client.poll.findMany({
      orderBy: { createdAt: "desc" },
    });

    return polls.map((poll) => ({
      ...poll,
      options: JSON.parse(poll.options as string),
    }));
  }

  // Vote operations with enhanced conflict resolution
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

  async castVoteWithConflictDetection(data: {
    pollId: string;
    sessionId: string;
    optionId: string;
  }): Promise<{
    vote: Vote;
    wasConflict: boolean;
    previousVote?: Vote;
  }> {
    return this.transaction(async (tx) => {
      // Check for existing vote
      const existingVote = await tx.vote.findUnique({
        where: {
          pollId_sessionId: {
            pollId: data.pollId,
            sessionId: data.sessionId,
          },
        },
      });

      const wasConflict =
        existingVote && existingVote.optionId !== data.optionId;

      // Cast vote with upsert for atomic operation
      const vote = await tx.vote.upsert({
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

      return {
        vote,
        wasConflict: wasConflict || false,
        previousVote: existingVote || undefined,
      };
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

  // Enhanced session operations with conflict resolution
  async createSession(data: {
    id: string;
    pollId: string;
    connectedAt?: Date;
    lastSeen?: Date;
  }): Promise<Session> {
    const now = new Date();
    return this.client.session.upsert({
      where: { id: data.id },
      update: {
        lastSeen: data.lastSeen || now,
        pollId: data.pollId, // Update poll association in case of conflict
      },
      create: {
        id: data.id,
        pollId: data.pollId,
        connectedAt: data.connectedAt || now,
        lastSeen: data.lastSeen || now,
      },
    });
  }

  async createSessionWithConflictDetection(data: {
    id: string;
    pollId: string;
    connectedAt?: Date;
    lastSeen?: Date;
  }): Promise<{
    session: Session;
    wasConflict: boolean;
    previousPollId?: string;
  }> {
    return this.transaction(async (tx) => {
      // Check for existing session
      const existingSession = await tx.session.findUnique({
        where: { id: data.id },
      });

      const wasConflict =
        existingSession && existingSession.pollId !== data.pollId;
      const previousPollId = existingSession?.pollId;

      const now = new Date();
      const session = await tx.session.upsert({
        where: { id: data.id },
        update: {
          lastSeen: data.lastSeen || now,
          pollId: data.pollId, // Update poll association
        },
        create: {
          id: data.id,
          pollId: data.pollId,
          connectedAt: data.connectedAt || now,
          lastSeen: data.lastSeen || now,
        },
      });

      return {
        session,
        wasConflict: wasConflict || false,
        previousPollId,
      };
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
    const pollOptions =
      typeof poll.options === "string"
        ? JSON.parse(poll.options)
        : poll.options;
    const optionsWithStats = (pollOptions as any[]).map((option: any) => ({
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

    console.log(
      `🧹 Cleaned up ${result.count} inactive sessions (older than ${timeoutMinutes} minutes)`
    );
    return result.count;
  }

  async validateSession(
    sessionId: string,
    pollId?: string
  ): Promise<{
    isValid: boolean;
    session?: Session;
    conflicts?: {
      pollMismatch: boolean;
      expectedPollId?: string;
      actualPollId?: string;
    };
  }> {
    try {
      const session = await this.client.session.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        return { isValid: false };
      }

      // Check if session is expired (older than 24 hours)
      const sessionAge = Date.now() - session.lastSeen.getTime();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours

      if (sessionAge > maxAge) {
        return {
          isValid: false,
          session,
        };
      }

      // Check for poll conflicts if pollId is provided
      let conflicts;
      if (pollId && session.pollId !== pollId) {
        conflicts = {
          pollMismatch: true,
          expectedPollId: pollId,
          actualPollId: session.pollId,
        };
      }

      return {
        isValid: true,
        session,
        conflicts,
      };
    } catch (error) {
      console.error("❌ Error validating session:", error);
      return { isValid: false };
    }
  }

  async getSessionWithVote(
    sessionId: string,
    pollId: string
  ): Promise<{
    session: Session | null;
    vote: Vote | null;
    hasConflicts: boolean;
  }> {
    try {
      const [session, vote] = await Promise.all([
        this.client.session.findUnique({
          where: { id: sessionId },
        }),
        this.client.vote.findUnique({
          where: {
            pollId_sessionId: {
              pollId,
              sessionId,
            },
          },
        }),
      ]);

      const hasConflicts = session ? session.pollId !== pollId : false;

      return {
        session,
        vote,
        hasConflicts,
      };
    } catch (error) {
      console.error("❌ Error getting session with vote:", error);
      return {
        session: null,
        vote: null,
        hasConflicts: false,
      };
    }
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

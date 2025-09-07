import Redis from "ioredis";
import config from "../utils/config";

export interface SessionData {
  id: string;
  pollId: string;
  connectedAt: Date;
  lastSeen: Date;
  socketId?: string;
  metadata?: Record<string, any>;
}

export interface CachedPollData {
  id: string;
  title: string;
  description?: string;
  options: any[];
  totalVotes: number;
  isActive: boolean;
  updatedAt: Date;
}

export class RedisService {
  private client: Redis;
  private isConnected: boolean = false;

  constructor() {
    this.client = new Redis(config.REDIS_URL || "redis://localhost:6379", {
      enableReadyCheck: false,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.client.on("connect", () => {
      console.log("🔗 Redis connected");
      this.isConnected = true;
    });

    this.client.on("ready", () => {
      console.log("✅ Redis ready");
    });

    this.client.on("error", (error) => {
      console.error("❌ Redis error:", error);
      this.isConnected = false;
    });

    this.client.on("close", () => {
      console.log("🔌 Redis connection closed");
      this.isConnected = false;
    });

    this.client.on("reconnecting", () => {
      console.log("🔄 Redis reconnecting...");
    });
  }

  async initialize(): Promise<void> {
    try {
      await this.client.connect();
      console.log("✅ Redis service initialized");
    } catch (error) {
      console.error("❌ Failed to initialize Redis service:", error);
      throw error;
    }
  }

  async cleanup(): Promise<void> {
    try {
      await this.client.quit();
      console.log("✅ Redis service cleanup completed");
    } catch (error) {
      console.error("❌ Error during Redis cleanup:", error);
    }
  }

  isHealthy(): boolean {
    return this.isConnected;
  }

  // Session management methods
  async storeSession(
    sessionData: SessionData,
    ttlSeconds: number = 3600
  ): Promise<void> {
    try {
      const key = this.getSessionKey(sessionData.id);
      const data = {
        ...sessionData,
        connectedAt: sessionData.connectedAt.toISOString(),
        lastSeen: sessionData.lastSeen.toISOString(),
      };

      await this.client.setex(key, ttlSeconds, JSON.stringify(data));

      // Also add to poll participants set
      const pollParticipantsKey = this.getPollParticipantsKey(
        sessionData.pollId
      );
      await this.client.sadd(pollParticipantsKey, sessionData.id);
      await this.client.expire(pollParticipantsKey, ttlSeconds);

      console.log(`📝 Session ${sessionData.id} stored in Redis`);
    } catch (error) {
      console.error("❌ Error storing session in Redis:", error);
      throw error;
    }
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    try {
      const key = this.getSessionKey(sessionId);
      const data = await this.client.get(key);

      if (!data) {
        return null;
      }

      const parsed = JSON.parse(data);
      return {
        ...parsed,
        connectedAt: new Date(parsed.connectedAt),
        lastSeen: new Date(parsed.lastSeen),
      };
    } catch (error) {
      console.error("❌ Error getting session from Redis:", error);
      return null;
    }
  }

  async updateSessionActivity(
    sessionId: string,
    ttlSeconds: number = 3600
  ): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (!session) {
        console.warn(`⚠️ Session ${sessionId} not found for activity update`);
        return;
      }

      session.lastSeen = new Date();
      await this.storeSession(session, ttlSeconds);
    } catch (error) {
      console.error("❌ Error updating session activity:", error);
      throw error;
    }
  }

  async removeSession(sessionId: string): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (session) {
        // Remove from poll participants set
        const pollParticipantsKey = this.getPollParticipantsKey(session.pollId);
        await this.client.srem(pollParticipantsKey, sessionId);
      }

      // Remove session data
      const key = this.getSessionKey(sessionId);
      await this.client.del(key);

      console.log(`🗑️ Session ${sessionId} removed from Redis`);
    } catch (error) {
      console.error("❌ Error removing session from Redis:", error);
      throw error;
    }
  }

  async getActiveSessions(pollId: string): Promise<SessionData[]> {
    try {
      const pollParticipantsKey = this.getPollParticipantsKey(pollId);
      const sessionIds = await this.client.smembers(pollParticipantsKey);

      const sessions: SessionData[] = [];
      for (const sessionId of sessionIds) {
        const session = await this.getSession(sessionId);
        if (session) {
          sessions.push(session);
        }
      }

      return sessions;
    } catch (error) {
      console.error("❌ Error getting active sessions:", error);
      return [];
    }
  }

  async getActiveSessionCount(pollId: string): Promise<number> {
    try {
      const pollParticipantsKey = this.getPollParticipantsKey(pollId);
      return await this.client.scard(pollParticipantsKey);
    } catch (error) {
      console.error("❌ Error getting active session count:", error);
      return 0;
    }
  }

  async cleanupExpiredSessions(pollId: string): Promise<number> {
    try {
      const pollParticipantsKey = this.getPollParticipantsKey(pollId);
      const sessionIds = await this.client.smembers(pollParticipantsKey);

      let cleanedCount = 0;
      for (const sessionId of sessionIds) {
        const session = await this.getSession(sessionId);
        if (!session) {
          // Session expired, remove from participants set
          await this.client.srem(pollParticipantsKey, sessionId);
          cleanedCount++;
        }
      }

      console.log(
        `🧹 Cleaned up ${cleanedCount} expired sessions for poll ${pollId}`
      );
      return cleanedCount;
    } catch (error) {
      console.error("❌ Error cleaning up expired sessions:", error);
      return 0;
    }
  }

  // Poll data caching methods
  async cachePollData(
    pollData: CachedPollData,
    ttlSeconds: number = 300
  ): Promise<void> {
    try {
      const key = this.getPollCacheKey(pollData.id);
      const data = {
        ...pollData,
        updatedAt: pollData.updatedAt.toISOString(),
      };

      await this.client.setex(key, ttlSeconds, JSON.stringify(data));
      console.log(`📝 Poll data cached for poll ${pollData.id}`);
    } catch (error) {
      console.error("❌ Error caching poll data:", error);
      throw error;
    }
  }

  async getCachedPollData(pollId: string): Promise<CachedPollData | null> {
    try {
      const key = this.getPollCacheKey(pollId);
      const data = await this.client.get(key);

      if (!data) {
        return null;
      }

      const parsed = JSON.parse(data);
      return {
        ...parsed,
        updatedAt: new Date(parsed.updatedAt),
      };
    } catch (error) {
      console.error("❌ Error getting cached poll data:", error);
      return null;
    }
  }

  async invalidatePollCache(pollId: string): Promise<void> {
    try {
      const key = this.getPollCacheKey(pollId);
      await this.client.del(key);
      console.log(`🗑️ Poll cache invalidated for poll ${pollId}`);
    } catch (error) {
      console.error("❌ Error invalidating poll cache:", error);
      throw error;
    }
  }

  // Vote counting cache methods
  async cacheVoteCounts(
    pollId: string,
    voteCounts: Record<string, number>,
    ttlSeconds: number = 60
  ): Promise<void> {
    try {
      const key = this.getVoteCountsKey(pollId);
      await this.client.setex(key, ttlSeconds, JSON.stringify(voteCounts));
    } catch (error) {
      console.error("❌ Error caching vote counts:", error);
      throw error;
    }
  }

  async getCachedVoteCounts(
    pollId: string
  ): Promise<Record<string, number> | null> {
    try {
      const key = this.getVoteCountsKey(pollId);
      const data = await this.client.get(key);

      if (!data) {
        return null;
      }

      return JSON.parse(data);
    } catch (error) {
      console.error("❌ Error getting cached vote counts:", error);
      return null;
    }
  }

  async invalidateVoteCounts(pollId: string): Promise<void> {
    try {
      const key = this.getVoteCountsKey(pollId);
      await this.client.del(key);
    } catch (error) {
      console.error("❌ Error invalidating vote counts cache:", error);
      throw error;
    }
  }

  // Utility methods for generating Redis keys
  private getSessionKey(sessionId: string): string {
    return `session:${sessionId}`;
  }

  private getPollParticipantsKey(pollId: string): string {
    return `poll:${pollId}:participants`;
  }

  private getPollCacheKey(pollId: string): string {
    return `poll:${pollId}:data`;
  }

  private getVoteCountsKey(pollId: string): string {
    return `poll:${pollId}:votes`;
  }

  // Health check method
  async healthCheck(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === "PONG";
    } catch (error) {
      console.error("❌ Redis health check failed:", error);
      return false;
    }
  }

  // Batch operations for efficiency
  async batchUpdateSessions(
    sessionUpdates: Array<{ sessionId: string; ttlSeconds?: number }>
  ): Promise<void> {
    try {
      const pipeline = this.client.pipeline();

      for (const update of sessionUpdates) {
        const session = await this.getSession(update.sessionId);
        if (session) {
          session.lastSeen = new Date();
          const key = this.getSessionKey(update.sessionId);
          const data = {
            ...session,
            connectedAt: session.connectedAt.toISOString(),
            lastSeen: session.lastSeen.toISOString(),
          };
          pipeline.setex(key, update.ttlSeconds || 3600, JSON.stringify(data));
        }
      }

      await pipeline.exec();
      console.log(`📝 Batch updated ${sessionUpdates.length} sessions`);
    } catch (error) {
      console.error("❌ Error in batch session update:", error);
      throw error;
    }
  }
}

// Export singleton instance
export const redisService = new RedisService();

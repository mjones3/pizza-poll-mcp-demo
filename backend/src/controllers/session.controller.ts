import { Request, Response, NextFunction } from "express";
import { databaseService } from "../services/database.service";
import { redisService } from "../services/redis.service";
import { serviceLocator } from "../services/service-locator";
import { asyncHandler } from "../middleware/errorHandler";
import { z } from "zod";

// Validation schemas
const sessionQuerySchema = z.object({
  pollId: z.string().min(1, "Poll ID is required").optional(),
  limit: z.string().transform(Number).optional(),
  offset: z.string().transform(Number).optional(),
});

const cleanupQuerySchema = z.object({
  timeoutMinutes: z
    .union([z.string().transform(Number), z.number()])
    .refine((val) => val >= 1 && val <= 1440, {
      message: "Timeout must be between 1 and 1440 minutes",
    })
    .optional(), // 1 minute to 24 hours
});

export class SessionController {
  /**
   * Get active sessions for a poll
   * GET /api/sessions?pollId=uuid
   */
  getActiveSessions = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const {
        pollId,
        limit = 50,
        offset = 0,
      } = sessionQuerySchema.parse(req.query);

      if (!pollId) {
        return res.status(400).json({
          error: {
            code: "MISSING_POLL_ID",
            message: "Poll ID is required",
          },
        });
      }

      try {
        // Check if poll exists
        const poll = await databaseService.getPoll(pollId);
        if (!poll) {
          return res.status(404).json({
            error: {
              code: "POLL_NOT_FOUND",
              message: "Poll not found",
            },
          });
        }

        // Get active sessions from Redis if available, otherwise from database
        let sessions;
        let source = "database";

        if (redisService.isHealthy()) {
          sessions = await redisService.getActiveSessions(pollId);
          source = "redis";
        } else {
          const dbSessions = await databaseService.getActiveSessionsForPoll(
            pollId,
            5
          );
          sessions = dbSessions.map((session) => ({
            id: session.id,
            pollId: session.pollId,
            connectedAt: session.connectedAt,
            lastSeen: session.lastSeen,
          }));
        }

        // Apply pagination
        const paginatedSessions = sessions.slice(offset, offset + limit);

        return res.json({
          sessions: paginatedSessions,
          pagination: {
            total: sessions.length,
            limit,
            offset,
            hasMore: offset + limit < sessions.length,
          },
          metadata: {
            pollId,
            source,
            timestamp: new Date().toISOString(),
          },
        });
      } catch (error) {
        console.error("Error getting active sessions:", error);
        return res.status(500).json({
          error: {
            code: "INTERNAL_ERROR",
            message: "Failed to retrieve active sessions",
          },
        });
      }
    }
  );

  /**
   * Get session statistics for a poll
   * GET /api/sessions/stats?pollId=uuid
   */
  getSessionStats = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { pollId } = sessionQuerySchema.parse(req.query);

      if (!pollId) {
        return res.status(400).json({
          error: {
            code: "MISSING_POLL_ID",
            message: "Poll ID is required",
          },
        });
      }

      try {
        // Check if poll exists
        const poll = await databaseService.getPoll(pollId);
        if (!poll) {
          return res.status(404).json({
            error: {
              code: "POLL_NOT_FOUND",
              message: "Poll not found",
            },
          });
        }

        // Get session statistics
        const [activeSessionCount, totalVotes, connectedParticipants] =
          await Promise.all([
            redisService.isHealthy()
              ? redisService.getActiveSessionCount(pollId)
              : databaseService.getActiveSessionCount(pollId, 5),
            databaseService.getTotalVotesForPoll(pollId),
            serviceLocator
              .getWebSocketService()
              .getConnectedParticipantsAsync(pollId),
          ]);

        // Get historical session data from database
        const allSessions = await databaseService.client.session.findMany({
          where: { pollId },
          select: {
            connectedAt: true,
            lastSeen: true,
          },
          orderBy: { connectedAt: "desc" },
        });

        // Calculate session duration statistics
        const sessionDurations = allSessions.map((session) => {
          const duration =
            session.lastSeen.getTime() - session.connectedAt.getTime();
          return Math.max(0, duration / 1000); // Duration in seconds
        });

        const avgSessionDuration =
          sessionDurations.length > 0
            ? sessionDurations.reduce((sum, duration) => sum + duration, 0) /
              sessionDurations.length
            : 0;

        const maxSessionDuration =
          sessionDurations.length > 0 ? Math.max(...sessionDurations) : 0;

        return res.json({
          pollId,
          statistics: {
            activeSessions: activeSessionCount,
            connectedParticipants,
            totalVotes,
            totalHistoricalSessions: allSessions.length,
            sessionDurations: {
              average: Math.round(avgSessionDuration),
              maximum: Math.round(maxSessionDuration),
              unit: "seconds",
            },
          },
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Error getting session statistics:", error);
        return res.status(500).json({
          error: {
            code: "INTERNAL_ERROR",
            message: "Failed to retrieve session statistics",
          },
        });
      }
    }
  );

  /**
   * Get session information by session ID
   * GET /api/sessions/:sessionId
   */
  getSession = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { sessionId } = req.params;

      if (!sessionId) {
        return res.status(400).json({
          error: {
            code: "MISSING_SESSION_ID",
            message: "Session ID is required",
          },
        });
      }

      try {
        // Get session from WebSocket service (which checks Redis first, then database)
        const session = await serviceLocator
          .getWebSocketService()
          .getSessionInfo(sessionId);

        if (!session) {
          return res.status(404).json({
            error: {
              code: "SESSION_NOT_FOUND",
              message: "Session not found",
            },
          });
        }

        // Get additional session context
        const [poll, userVote] = await Promise.all([
          databaseService.getPoll(session.pollId),
          databaseService.getUserVote(session.pollId, sessionId),
        ]);

        return res.json({
          session: {
            id: session.id,
            pollId: session.pollId,
            connectedAt: session.connectedAt.toISOString(),
            lastSeen: session.lastSeen.toISOString(),
            duration: Math.round(
              (session.lastSeen.getTime() - session.connectedAt.getTime()) /
                1000
            ),
          },
          poll: poll
            ? {
                id: poll.id,
                title: poll.title,
                isActive: poll.isActive,
              }
            : null,
          vote: userVote
            ? {
                optionId: userVote.optionId,
                votedAt: userVote.votedAt.toISOString(),
              }
            : null,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Error getting session:", error);
        return res.status(500).json({
          error: {
            code: "INTERNAL_ERROR",
            message: "Failed to retrieve session information",
          },
        });
      }
    }
  );

  /**
   * Cleanup inactive sessions
   * POST /api/sessions/cleanup
   */
  cleanupSessions = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const parsed = cleanupQuerySchema.parse(req.body);
      const timeoutMinutes = parsed.timeoutMinutes ?? 30;

      try {
        // Cleanup sessions from database
        const dbCleanupCount = await databaseService.cleanupInactiveSessions(
          timeoutMinutes
        );

        // Cleanup sessions from Redis for all active polls
        let redisCleanupCount = 0;
        if (redisService.isHealthy()) {
          const polls = await databaseService.getAllPolls();
          for (const poll of polls) {
            const cleaned = await redisService.cleanupExpiredSessions(poll.id);
            redisCleanupCount += cleaned;
          }
        }

        return res.json({
          cleanup: {
            database: {
              sessionsRemoved: dbCleanupCount,
              timeoutMinutes,
            },
            redis: {
              sessionsRemoved: redisCleanupCount,
              enabled: redisService.isHealthy(),
            },
          },
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Error during session cleanup:", error);
        return res.status(500).json({
          error: {
            code: "INTERNAL_ERROR",
            message: "Failed to cleanup sessions",
          },
        });
      }
    }
  );

  /**
   * Get all active sessions across all polls (admin endpoint)
   * GET /api/sessions/all
   */
  getAllActiveSessions = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { limit = 100, offset = 0 } = sessionQuerySchema.parse(req.query);

      try {
        // Get all active polls
        const polls = await databaseService.getAllPolls();
        const allSessions = [];

        // Collect sessions from all polls
        for (const poll of polls) {
          let sessions;
          if (redisService.isHealthy()) {
            sessions = await redisService.getActiveSessions(poll.id);
          } else {
            const dbSessions = await databaseService.getActiveSessionsForPoll(
              poll.id,
              5
            );
            sessions = dbSessions.map((session) => ({
              id: session.id,
              pollId: session.pollId,
              connectedAt: session.connectedAt,
              lastSeen: session.lastSeen,
            }));
          }

          // Add poll context to sessions
          const sessionsWithPoll = sessions.map((session) => ({
            ...session,
            poll: {
              id: poll.id,
              title: poll.title,
              isActive: poll.isActive,
            },
          }));

          allSessions.push(...sessionsWithPoll);
        }

        // Sort by last seen (most recent first)
        allSessions.sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime());

        // Apply pagination
        const paginatedSessions = allSessions.slice(offset, offset + limit);

        return res.json({
          sessions: paginatedSessions,
          pagination: {
            total: allSessions.length,
            limit,
            offset,
            hasMore: offset + limit < allSessions.length,
          },
          summary: {
            totalActiveSessions: allSessions.length,
            totalPolls: polls.length,
            activePolls: polls.filter((p) => p.isActive).length,
          },
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Error getting all active sessions:", error);
        return res.status(500).json({
          error: {
            code: "INTERNAL_ERROR",
            message: "Failed to retrieve all active sessions",
          },
        });
      }
    }
  );
}

export const sessionController = new SessionController();

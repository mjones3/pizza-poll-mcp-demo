import { Request, Response, NextFunction } from "express";
import { databaseService } from "../services/database.service";
import { CustomError, asyncHandler } from "../middleware/errorHandler";
import { transformPollToResponse } from "../utils/transformers";
import {
  SubmitVoteRequest,
  VoteQueryParams,
  VoteIdParams,
} from "../schemas/vote.schemas";
import { PollIdParams } from "../schemas/poll.schemas";
import { randomUUID } from "crypto";

// Import WebSocket service for real-time broadcasting
let webSocketService: any = null;
try {
  // Dynamic import to avoid circular dependency issues
  const serverModule = require("../index");
  webSocketService = serverModule.webSocketService;
} catch (error) {
  console.warn("⚠️ WebSocket service not available for vote broadcasting");
}

export class VoteController {
  /**
   * Submit a vote for a poll
   * POST /api/polls/:id/vote
   */
  submitVote = asyncHandler(
    async (
      req: Request<PollIdParams, {}, SubmitVoteRequest>,
      res: Response,
      next: NextFunction
    ) => {
      const { id: pollId } = req.params;
      const { optionId } = req.body;

      // Enhanced session ID management
      let sessionId = req.headers["x-session-id"] as string;
      let sessionConflictResolved = false;

      if (!sessionId) {
        sessionId = randomUUID();
        console.log("🆕 Generated new session ID:", sessionId);
      } else {
        console.log("🔑 Using existing session ID:", sessionId);
      }

      // Use database transaction for concurrent vote processing with enhanced conflict resolution
      const result = await databaseService.transaction(async (tx) => {
        // Check if poll exists and is active
        const poll = await tx.poll.findUnique({
          where: { id: pollId },
        });

        if (!poll) {
          throw new CustomError("Poll not found", 404);
        }

        if (!poll.isActive) {
          throw new CustomError("Poll is not active", 400);
        }

        // Validate that the option exists in the poll
        const pollOptions = JSON.parse(poll.options as string) as any[];
        const validOption = pollOptions.find((opt) => opt.id === optionId);
        if (!validOption) {
          throw new CustomError("Invalid option ID", 400);
        }

        // Enhanced session management with conflict detection
        const existingSession = await tx.session.findUnique({
          where: { id: sessionId },
        });

        let sessionData;
        if (existingSession) {
          // Update existing session
          sessionData = await tx.session.update({
            where: { id: sessionId },
            data: {
              lastSeen: new Date(),
              pollId: pollId, // Ensure session is associated with current poll
            },
          });

          // Check if session was associated with a different poll (conflict)
          if (existingSession.pollId !== pollId) {
            console.log(
              `⚠️ Session conflict detected: session ${sessionId} moved from poll ${existingSession.pollId} to ${pollId}`
            );
            sessionConflictResolved = true;
          }
        } else {
          // Create new session
          sessionData = await tx.session.create({
            data: {
              id: sessionId,
              pollId: pollId,
              connectedAt: new Date(),
              lastSeen: new Date(),
            },
          });
          console.log("🆕 Created new session in database:", sessionId);
        }

        // Enhanced vote conflict resolution
        const existingVote = await tx.vote.findUnique({
          where: {
            pollId_sessionId: {
              pollId: pollId,
              sessionId: sessionId,
            },
          },
        });

        let voteConflictInfo = null;
        if (existingVote && existingVote.optionId !== optionId) {
          voteConflictInfo = {
            previousVote: {
              optionId: existingVote.optionId,
              votedAt: existingVote.votedAt,
            },
            newVote: {
              optionId: optionId,
              votedAt: new Date(),
            },
            conflictType: "vote_change",
            resolved: true,
          };
          console.log(
            `🔄 Vote conflict resolved: session ${sessionId} changed vote from ${existingVote.optionId} to ${optionId}`
          );
        }

        // Cast vote with atomic upsert for conflict resolution
        const vote = await tx.vote.upsert({
          where: {
            pollId_sessionId: {
              pollId: pollId,
              sessionId: sessionId,
            },
          },
          update: {
            optionId: optionId,
            votedAt: new Date(),
          },
          create: {
            pollId: pollId,
            sessionId: sessionId,
            optionId: optionId,
          },
        });

        return {
          vote,
          poll,
          session: sessionData,
          voteConflictInfo,
          sessionConflictResolved,
        };
      });

      // Get updated vote counts and statistics
      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
        databaseService.getActiveSessionCount(pollId),
      ]);

      // Transform poll response with updated vote counts
      const pollResponse = transformPollToResponse(
        result.poll,
        voteCounts,
        totalVotes
      );

      // Broadcast vote update to WebSocket clients
      if (webSocketService) {
        try {
          await webSocketService.broadcastVoteUpdate(
            pollId,
            optionId,
            sessionId
          );
        } catch (error) {
          console.error("❌ Failed to broadcast vote update:", error);
          // Don't fail the request if WebSocket broadcast fails
        }
      }

      // Set session ID and conflict resolution headers
      res.setHeader("x-session-id", sessionId);
      if (sessionConflictResolved) {
        res.setHeader("x-session-conflict", "resolved");
      }

      // Prepare response message based on conflict resolution
      let message = "Vote submitted successfully";
      if (result.voteConflictInfo) {
        message = `Vote updated successfully (changed from ${result.voteConflictInfo.previousVote.optionId} to ${optionId})`;
      } else if (sessionConflictResolved) {
        message = "Vote submitted successfully (session conflict resolved)";
      }

      res.status(200).json({
        success: true,
        data: {
          vote: {
            id: result.vote.id,
            pollId: result.vote.pollId,
            sessionId: result.vote.sessionId,
            optionId: result.vote.optionId,
            votedAt: result.vote.votedAt.toISOString(),
          },
          poll: pollResponse,
          totalVotes,
          activeParticipants: activeSessionCount,
          session: {
            id: result.session.id,
            pollId: result.session.pollId,
            connectedAt: result.session.connectedAt.toISOString(),
            lastSeen: result.session.lastSeen.toISOString(),
          },
          conflictResolution: result.voteConflictInfo
            ? {
                previousVote: result.voteConflictInfo.previousVote,
                newVote: result.voteConflictInfo.newVote,
                conflictType: result.voteConflictInfo.conflictType,
                resolved: result.voteConflictInfo.resolved,
              }
            : undefined,
        },
        message,
      });
    }
  );

  /**
   * Get votes for a poll with aggregated results
   * GET /api/polls/:id/votes
   */
  getPollVotes = asyncHandler(
    async (
      req: Request<PollIdParams, {}, {}, VoteQueryParams>,
      res: Response,
      next: NextFunction
    ) => {
      const { id: pollId } = req.params;
      const { limit = 50, offset = 0 } = req.query;

      // Check if poll exists
      const poll = await databaseService.getPoll(pollId);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      // Get votes with pagination
      const votes = await databaseService.getVotesForPoll(pollId);
      const totalCount = votes.length;
      const paginatedVotes = votes.slice(offset, offset + limit);

      // Get aggregated statistics
      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
        databaseService.getActiveSessionCount(pollId),
      ]);

      // Transform poll response
      const pollResponse = transformPollToResponse(
        poll,
        voteCounts,
        totalVotes
      );

      res.json({
        success: true,
        data: {
          poll: pollResponse,
          votes: paginatedVotes.map((vote) => ({
            id: vote.id,
            pollId: vote.pollId,
            sessionId: vote.sessionId,
            optionId: vote.optionId,
            votedAt: vote.votedAt.toISOString(),
          })),
          statistics: {
            totalVotes,
            activeParticipants: activeSessionCount,
            voteCounts,
          },
        },
        pagination: {
          total: totalCount,
          limit,
          offset,
          hasMore: offset + limit < totalCount,
        },
      });
    }
  );

  /**
   * Get vote counts and percentages for a poll
   * GET /api/polls/:id/vote-counts
   */
  getVoteCounts = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id: pollId } = req.params;

      // Check if poll exists
      const poll = await databaseService.getPoll(pollId);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      // Get vote statistics
      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
        databaseService.getActiveSessionCount(pollId),
      ]);

      // Calculate percentages for each option
      const pollOptions =
        typeof poll.options === "string"
          ? JSON.parse(poll.options)
          : poll.options;
      const optionsWithStats = pollOptions.map((option: any) => {
        const votes = voteCounts[option.id] || 0;
        const percentage = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;

        return {
          id: option.id,
          text: option.text,
          icon: option.icon,
          votes,
          percentage: Math.round(percentage * 100) / 100, // Round to 2 decimal places
        };
      });

      res.json({
        success: true,
        data: {
          pollId,
          title: poll.title,
          totalVotes,
          activeParticipants: activeSessionCount,
          options: optionsWithStats,
          lastUpdated: poll.updatedAt.toISOString(),
        },
      });
    }
  );

  /**
   * Get user's vote for a specific poll
   * GET /api/polls/:id/my-vote
   */
  getMyVote = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id: pollId } = req.params;
      const sessionId = req.headers["x-session-id"] as string;

      if (!sessionId) {
        return res.json({
          success: true,
          data: {
            hasVoted: false,
            vote: null,
          },
        });
      }

      // Check if poll exists
      const poll = await databaseService.getPoll(pollId);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      // Get user's vote
      const vote = await databaseService.client.vote.findUnique({
        where: {
          pollId_sessionId: {
            pollId: pollId,
            sessionId: sessionId,
          },
        },
      });

      if (!vote) {
        return res.json({
          success: true,
          data: {
            hasVoted: false,
            vote: null,
          },
        });
      }

      return res.json({
        success: true,
        data: {
          hasVoted: true,
          vote: {
            id: vote.id,
            pollId: vote.pollId,
            sessionId: vote.sessionId,
            optionId: vote.optionId,
            votedAt: vote.votedAt.toISOString(),
          },
        },
      });
    }
  );
}

export const voteController = new VoteController();

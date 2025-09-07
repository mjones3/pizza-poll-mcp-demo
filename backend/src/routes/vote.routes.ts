import { Router } from "express";
import { voteController } from "../controllers/vote.controller";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validation";
import { submitVoteSchema, voteQuerySchema } from "../schemas/vote.schemas";
import { pollIdSchema } from "../schemas/poll.schemas";

const router = Router();

/**
 * @route   POST /api/polls/:id/vote
 * @desc    Submit a vote for a poll
 * @access  Public
 */
router.post(
  "/:id/vote",
  validateParams(pollIdSchema),
  validateBody(submitVoteSchema),
  voteController.submitVote
);

/**
 * @route   GET /api/polls/:id/votes
 * @desc    Get all votes for a poll with aggregated results
 * @access  Public
 */
router.get(
  "/:id/votes",
  validateParams(pollIdSchema),
  validateQuery(voteQuerySchema),
  voteController.getPollVotes
);

/**
 * @route   GET /api/polls/:id/vote-counts
 * @desc    Get vote counts and percentages for a poll
 * @access  Public
 */
router.get(
  "/:id/vote-counts",
  validateParams(pollIdSchema),
  voteController.getVoteCounts
);

/**
 * @route   GET /api/polls/:id/my-vote
 * @desc    Get current user's vote for a specific poll
 * @access  Public
 */
router.get(
  "/:id/my-vote",
  validateParams(pollIdSchema),
  voteController.getMyVote
);

export default router;

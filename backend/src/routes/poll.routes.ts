import { Router } from "express";
import { pollController } from "../controllers/poll.controller";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validation";
import {
  createPollSchema,
  updatePollSchema,
  pollIdSchema,
  pollQuerySchema,
} from "../schemas/poll.schemas";

const router = Router();

/**
 * @route   GET /api/polls
 * @desc    Get all polls with optional filtering and pagination
 * @access  Public
 */
router.get("/", validateQuery(pollQuerySchema), pollController.getAllPolls);

/**
 * @route   POST /api/polls
 * @desc    Create a new poll
 * @access  Admin (for now, public for development)
 */
router.post("/", validateBody(createPollSchema), pollController.createPoll);

/**
 * @route   GET /api/polls/:id
 * @desc    Get a specific poll by ID
 * @access  Public
 */
router.get("/:id", validateParams(pollIdSchema), pollController.getPoll);

/**
 * @route   PUT /api/polls/:id
 * @desc    Update a poll
 * @access  Admin (for now, public for development)
 */
router.put(
  "/:id",
  validateParams(pollIdSchema),
  validateBody(updatePollSchema),
  pollController.updatePoll
);

/**
 * @route   DELETE /api/polls/:id
 * @desc    Delete a poll
 * @access  Admin (for now, public for development)
 */
router.delete("/:id", validateParams(pollIdSchema), pollController.deletePoll);

/**
 * @route   GET /api/polls/:id/results
 * @desc    Get poll results with vote counts and statistics
 * @access  Public
 */
router.get(
  "/:id/results",
  validateParams(pollIdSchema),
  pollController.getPollResults
);

export default router;

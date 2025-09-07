import { Router } from "express";
import { sessionController } from "../controllers/session.controller";

const router = Router();

/**
 * @route   GET /api/sessions
 * @desc    Get active sessions for a specific poll
 * @query   pollId (required), limit (optional), offset (optional)
 * @access  Public
 */
router.get("/", sessionController.getActiveSessions);

/**
 * @route   GET /api/sessions/stats
 * @desc    Get session statistics for a specific poll
 * @query   pollId (required)
 * @access  Public
 */
router.get("/stats", sessionController.getSessionStats);

/**
 * @route   GET /api/sessions/all
 * @desc    Get all active sessions across all polls (admin endpoint)
 * @query   limit (optional), offset (optional)
 * @access  Public (should be protected in production)
 */
router.get("/all", sessionController.getAllActiveSessions);

/**
 * @route   POST /api/sessions/cleanup
 * @desc    Cleanup inactive sessions
 * @body    timeoutMinutes (optional, default: 30)
 * @access  Public (should be protected in production)
 */
router.post("/cleanup", sessionController.cleanupSessions);

/**
 * @route   GET /api/sessions/:sessionId
 * @desc    Get session information by session ID
 * @param   sessionId
 * @access  Public
 */
router.get("/:sessionId", sessionController.getSession);

export default router;

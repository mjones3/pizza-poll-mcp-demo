import { Router } from "express";
import {
  reportClientError,
  getErrorStats,
  getRecentErrors,
  clearErrorLogs,
  exportErrorLogs,
  getSystemHealth,
} from "../controllers/error.controller";

const router = Router();

// Public routes
router.post("/report", reportClientError);
router.get("/health", getSystemHealth);

// Admin routes (in a real app, these would be protected)
router.get("/stats", getErrorStats);
router.get("/recent", getRecentErrors);
router.delete("/clear", clearErrorLogs);
router.get("/export", exportErrorLogs);

export default router;

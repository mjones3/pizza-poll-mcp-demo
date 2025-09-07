import { Router } from "express";
import { metricsController } from "../controllers/metrics.controller";

const router = Router();

/**
 * @route   GET /api/health
 * @desc    Enhanced health check with system information
 * @access  Public
 */
router.get("/health", metricsController.healthCheck);

/**
 * @route   GET /api/metrics
 * @desc    System metrics and statistics
 * @access  Public (should be restricted in production)
 */
router.get("/metrics", metricsController.getMetrics);

/**
 * @route   GET /api/ready
 * @desc    Kubernetes readiness probe
 * @access  Public
 */
router.get("/ready", metricsController.readinessCheck);

/**
 * @route   GET /api/live
 * @desc    Kubernetes liveness probe
 * @access  Public
 */
router.get("/live", metricsController.livenessCheck);

/**
 * @route   GET /api/performance
 * @desc    Detailed performance metrics
 * @access  Public (should be restricted in production)
 */
router.get("/performance", metricsController.getPerformanceMetrics);

/**
 * @route   GET /api/errors
 * @desc    Error logs and statistics
 * @access  Public (should be restricted in production)
 */
router.get("/errors", metricsController.getErrorLogs);

/**
 * @route   GET /api/websocket-metrics
 * @desc    WebSocket connection and event metrics
 * @access  Public (should be restricted in production)
 */
router.get("/websocket-metrics", metricsController.getWebSocketMetrics);

/**
 * @route   GET /api/database-performance
 * @desc    Database operation performance metrics
 * @access  Public (should be restricted in production)
 */
router.get("/database-performance", metricsController.getDatabasePerformance);

/**
 * @route   GET /api/monitoring-dashboard
 * @desc    Comprehensive monitoring dashboard with all metrics
 * @access  Public (should be restricted in production)
 */
router.get("/monitoring-dashboard", metricsController.getMonitoringDashboard);

export default router;

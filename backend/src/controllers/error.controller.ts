import { Request, Response } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { errorLoggingService } from "../services/error-logging.service";
import { z } from "zod";

// Schema for client error reports
const clientErrorSchema = z.object({
  type: z.string(),
  message: z.string(),
  stack: z.string().optional(),
  context: z.record(z.any()).optional(),
  userAgent: z.string().optional(),
  url: z.string().optional(),
  timestamp: z.string(),
});

/**
 * Report client-side errors
 */
export const reportClientError = asyncHandler(
  async (req: Request, res: Response) => {
    const errorData = clientErrorSchema.parse(req.body);

    // Log the client error
    errorLoggingService.logError(
      `Client Error: ${errorData.message}`,
      undefined,
      {
        type: `CLIENT_${errorData.type}`,
        stack: errorData.stack,
        userAgent: errorData.userAgent,
        url: errorData.url,
        clientTimestamp: errorData.timestamp,
        ...errorData.context,
      },
      "error"
    );

    res.status(200).json({
      success: true,
      message: "Error reported successfully",
    });
  }
);

/**
 * Get error statistics (admin only)
 */
export const getErrorStats = asyncHandler(
  async (req: Request, res: Response) => {
    const stats = errorLoggingService.getErrorStats();

    res.json({
      success: true,
      data: stats,
    });
  }
);

/**
 * Get recent errors (admin only)
 */
export const getRecentErrors = asyncHandler(
  async (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 50;
    const level = req.query.level as string;
    const type = req.query.type as string;

    let errors;
    if (level) {
      errors = errorLoggingService.getErrorsByLevel(level, limit);
    } else if (type) {
      errors = errorLoggingService.getErrorsByType(type, limit);
    } else {
      errors = errorLoggingService.getRecentErrors(limit);
    }

    res.json({
      success: true,
      data: errors,
    });
  }
);

/**
 * Clear error logs (admin only)
 */
export const clearErrorLogs = asyncHandler(
  async (req: Request, res: Response) => {
    errorLoggingService.clearLogs();

    res.json({
      success: true,
      message: "Error logs cleared successfully",
    });
  }
);

/**
 * Export error logs (admin only)
 */
export const exportErrorLogs = asyncHandler(
  async (req: Request, res: Response) => {
    const logs = errorLoggingService.exportLogs();

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="error-logs.json"'
    );
    res.send(logs);
  }
);

/**
 * Get system health including error rates
 */
export const getSystemHealth = asyncHandler(
  async (req: Request, res: Response) => {
    const stats = errorLoggingService.getErrorStats();
    const errorRate = errorLoggingService.getErrorRate(60); // Errors per minute in last hour
    const hasCriticalErrors = errorLoggingService.hasCriticalErrors(1); // Critical errors in last hour

    const health = {
      status: hasCriticalErrors
        ? "unhealthy"
        : errorRate > 10
        ? "degraded"
        : "healthy",
      timestamp: new Date().toISOString(),
      errors: {
        total: stats.total,
        rate: errorRate,
        hasCritical: hasCriticalErrors,
        byLevel: stats.byLevel,
        byType: stats.byType,
      },
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.env.npm_package_version || "1.0.0",
    };

    // Set appropriate HTTP status based on health
    const statusCode =
      health.status === "healthy"
        ? 200
        : health.status === "degraded"
        ? 200
        : 503;

    res.status(statusCode).json({
      success: true,
      data: health,
    });
  }
);

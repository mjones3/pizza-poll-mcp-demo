import { Request, Response, NextFunction } from "express";
import { performanceMonitoringService } from "../services/performance-monitoring.service";

interface PerformanceRequest extends Request {
  startTime?: number;
  requestId?: string;
}

/**
 * Middleware to track API performance metrics
 */
export const performanceMiddleware = (
  req: PerformanceRequest,
  res: Response,
  next: NextFunction
): void => {
  const startTime = Date.now();
  req.startTime = startTime;
  req.requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Calculate request size
  const requestSize = req.get("content-length")
    ? parseInt(req.get("content-length")!, 10)
    : 0;

  // Override res.end to capture response metrics
  const originalEnd = res.end;
  res.end = function (chunk?: any, encoding?: any): any {
    const duration = Date.now() - startTime;
    const responseSize = res.get("content-length")
      ? parseInt(res.get("content-length")!, 10)
      : chunk
      ? Buffer.byteLength(chunk, encoding)
      : 0;

    // Record the API metric
    performanceMonitoringService.recordApiMetric(
      `${req.method} ${req.route?.path || req.path}`,
      req.route?.path || req.path,
      req.method,
      res.statusCode,
      duration,
      {
        requestSize,
        responseSize,
      }
    );

    // Call original end method
    return originalEnd.call(this, chunk, encoding);
  };

  next();
};

/**
 * Middleware to track database operation performance
 */
export const createDatabasePerformanceWrapper = <
  T extends (...args: any[]) => Promise<any>
>(
  operation: string,
  fn: T
): T => {
  return (async (...args: any[]) => {
    const startTime = Date.now();
    let success = true;
    let error: Error | undefined;
    let result: any;

    try {
      result = await fn(...args);
      return result;
    } catch (err) {
      success = false;
      error = err as Error;
      throw err;
    } finally {
      const duration = Date.now() - startTime;

      // Extract metadata from result or error
      const metadata: any = {};
      if (result && typeof result === "object") {
        if (Array.isArray(result)) {
          metadata.rowsAffected = result.length;
        } else if (result.count !== undefined) {
          metadata.rowsAffected = result.count;
        }
      }

      performanceMonitoringService.recordDatabaseMetric(
        operation,
        duration,
        success,
        metadata
      );

      if (error) {
        console.error(`Database operation ${operation} failed:`, error);
      }
    }
  }) as T;
};

/**
 * Middleware to track WebSocket performance
 */
export const createWebSocketPerformanceWrapper = (
  operation: string,
  eventType: string,
  socketId: string,
  fn: (...args: any[]) => Promise<any>
) => {
  return async (...args: any[]) => {
    const startTime = Date.now();
    let success = true;
    let error: Error | undefined;

    try {
      const result = await fn(...args);
      return result;
    } catch (err) {
      success = false;
      error = err as Error;
      throw err;
    } finally {
      const duration = Date.now() - startTime;

      performanceMonitoringService.recordWebSocketMetric(
        operation,
        eventType,
        socketId,
        duration,
        success,
        {
          sessionId: args[0]?.sessionId,
          pollId: args[0]?.pollId,
        }
      );

      if (error) {
        console.error(`WebSocket operation ${operation} failed:`, error);
      }
    }
  };
};

/**
 * Express middleware to add request ID and timing
 */
export const requestTrackingMiddleware = (
  req: PerformanceRequest,
  res: Response,
  next: NextFunction
): void => {
  req.requestId = `req_${Date.now()}_${Math.random()
    .toString(36)
    .substr(2, 9)}`;
  req.startTime = Date.now();

  // Add request ID to response headers for debugging
  res.setHeader("X-Request-ID", req.requestId);

  next();
};

/**
 * Middleware to log slow requests
 */
export const slowRequestMiddleware = (thresholdMs: number = 1000) => {
  return (req: PerformanceRequest, res: Response, next: NextFunction): void => {
    const startTime = Date.now();

    res.on("finish", () => {
      const duration = Date.now() - startTime;

      if (duration > thresholdMs) {
        console.warn(
          `🐌 Slow request detected: ${req.method} ${req.path} took ${duration}ms`,
          {
            requestId: req.requestId,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            duration,
            userAgent: req.get("User-Agent"),
            ip: req.ip,
          }
        );
      }
    });

    next();
  };
};

import { DatabaseService } from "./database.service";
import { createDatabasePerformanceWrapper } from "../middleware/performance.middleware";
import { errorLoggingService } from "./error-logging.service";

/**
 * Enhanced database service with automatic performance monitoring
 */
class MonitoredDatabaseService extends DatabaseService {
  constructor() {
    super();
    this.wrapMethodsWithMonitoring();
  }

  private wrapMethodsWithMonitoring(): void {
    // Wrap all async methods with performance monitoring
    const methodsToWrap = [
      "createPoll",
      "getPoll",
      "updatePoll",
      "deletePoll",
      "getAllPolls",
      "castVote",
      "getVotesForPoll",
      "getTotalVotesForPoll",
      "createSession",
      "updateSession",
      "deleteSession",
      "getActiveSessionCount",
      "cleanupExpiredSessions",
      "healthCheck",
    ];

    methodsToWrap.forEach((methodName) => {
      const originalMethod = (this as any)[methodName];
      if (typeof originalMethod === "function") {
        (this as any)[methodName] = createDatabasePerformanceWrapper(
          methodName,
          originalMethod.bind(this)
        );
      }
    });
  }

  /**
   * Enhanced error handling for database operations
   */
  private async executeWithErrorHandling<T>(
    operation: string,
    fn: () => Promise<T>
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      errorLoggingService.logDatabaseError(
        `Database operation ${operation} failed`,
        error as Error,
        operation
      );
      throw error;
    }
  }

  /**
   * Get database connection pool metrics
   */
  async getConnectionPoolMetrics(): Promise<{
    activeConnections: number;
    idleConnections: number;
    totalConnections: number;
    maxConnections: number;
  }> {
    try {
      // Note: Prisma doesn't expose connection pool metrics directly
      // This is a placeholder for when using a different ORM or raw connections
      return {
        activeConnections: 0,
        idleConnections: 0,
        totalConnections: 0,
        maxConnections: 10, // Default Prisma pool size
      };
    } catch (error) {
      errorLoggingService.logDatabaseError(
        "Failed to get connection pool metrics",
        error as Error
      );
      throw error;
    }
  }

  /**
   * Get database performance statistics
   */
  async getDatabaseStats(): Promise<{
    totalQueries: number;
    averageQueryTime: number;
    slowQueries: number;
    errorRate: number;
  }> {
    try {
      // This would typically come from database monitoring tools
      // For now, return placeholder data
      return {
        totalQueries: 0,
        averageQueryTime: 0,
        slowQueries: 0,
        errorRate: 0,
      };
    } catch (error) {
      errorLoggingService.logDatabaseError(
        "Failed to get database statistics",
        error as Error
      );
      throw error;
    }
  }

  /**
   * Execute a raw query with monitoring
   */
  async executeRawQuery(query: string, params?: any[]): Promise<any> {
    const startTime = Date.now();

    try {
      const result = await this.client.$queryRawUnsafe(
        query,
        ...(params || [])
      );

      const duration = Date.now() - startTime;
      console.log(
        `📊 Raw query executed in ${duration}ms: ${query.substring(0, 100)}...`
      );

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      errorLoggingService.logDatabaseError(
        `Raw query failed after ${duration}ms`,
        error as Error,
        query,
        params
      );

      throw error;
    }
  }

  /**
   * Get table sizes and statistics
   */
  async getTableStatistics(): Promise<
    Record<
      string,
      {
        rowCount: number;
        sizeBytes: number;
        lastUpdated: Date;
      }
    >
  > {
    try {
      const tables = ["polls", "votes", "sessions"];
      const stats: Record<string, any> = {};

      for (const table of tables) {
        try {
          const countResult = await this.executeRawQuery(
            `SELECT COUNT(*) as count FROM "${table}"`
          );

          stats[table] = {
            rowCount: parseInt(countResult[0]?.count || "0"),
            sizeBytes: 0, // Would need database-specific queries
            lastUpdated: new Date(),
          };
        } catch (error) {
          console.warn(`Failed to get stats for table ${table}:`, error);
          stats[table] = {
            rowCount: 0,
            sizeBytes: 0,
            lastUpdated: new Date(),
          };
        }
      }

      return stats;
    } catch (error) {
      errorLoggingService.logDatabaseError(
        "Failed to get table statistics",
        error as Error
      );
      throw error;
    }
  }
}

// Export singleton instance
export const monitoredDatabaseService = new MonitoredDatabaseService();

// Mock PrismaClient before importing
const mockConnect = jest.fn();
const mockDisconnect = jest.fn();
const mockQueryRaw = jest.fn();

jest.mock("@prisma/client", () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    $connect: mockConnect,
    $disconnect: mockDisconnect,
    $queryRaw: mockQueryRaw,
  })),
}));

import {
  connectDatabase,
  disconnectDatabase,
  checkDatabaseHealth,
  withDatabase,
} from "../database";

describe("Database Utilities", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset console methods
    jest.spyOn(console, "log").mockImplementation();
    jest.spyOn(console, "error").mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("connectDatabase", () => {
    it("should connect successfully", async () => {
      mockConnect.mockResolvedValue(undefined);

      await expect(connectDatabase()).resolves.toBeUndefined();
      expect(mockConnect).toHaveBeenCalledTimes(1);
    });

    it("should throw error on connection failure", async () => {
      const error = new Error("Connection failed");
      mockConnect.mockRejectedValue(error);

      await expect(connectDatabase()).rejects.toThrow(
        "Failed to connect to database"
      );
    });
  });

  describe("disconnectDatabase", () => {
    it("should disconnect successfully", async () => {
      mockDisconnect.mockResolvedValue(undefined);

      await expect(disconnectDatabase()).resolves.toBeUndefined();
      expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });

    it("should handle disconnection errors gracefully", async () => {
      const error = new Error("Disconnection failed");
      mockDisconnect.mockRejectedValue(error);

      // Should not throw, just log the error
      await expect(disconnectDatabase()).resolves.toBeUndefined();
    });
  });

  describe("checkDatabaseHealth", () => {
    it("should return true when database is healthy", async () => {
      mockQueryRaw.mockResolvedValue([{ "?column?": 1 }]);

      const result = await checkDatabaseHealth();
      expect(result).toBe(true);
      expect(mockQueryRaw).toHaveBeenCalled();
    });

    it("should return false when database is unhealthy", async () => {
      mockQueryRaw.mockRejectedValue(new Error("Database error"));

      const result = await checkDatabaseHealth();
      expect(result).toBe(false);
    });
  });

  describe("withDatabase", () => {
    it("should execute operation successfully", async () => {
      const mockOperation = jest.fn().mockResolvedValue("success");

      const result = await withDatabase(mockOperation);

      expect(result).toBe("success");
      expect(mockOperation).toHaveBeenCalledWith(expect.any(Object));
    });

    it("should propagate operation errors", async () => {
      const error = new Error("Operation failed");
      const mockOperation = jest.fn().mockRejectedValue(error);

      await expect(withDatabase(mockOperation)).rejects.toThrow(
        "Operation failed"
      );
    });
  });
});

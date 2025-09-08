/**
 * Integration tests for Pizza API Service
 * These tests verify the API service works with the actual backend
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { pizzaApiService } from "../pizzaApiService";

// Only run integration tests if backend is available
const INTEGRATION_TESTS_ENABLED =
  import.meta.env.RUN_INTEGRATION_TESTS === "true";

describe.skipIf(!INTEGRATION_TESTS_ENABLED)(
  "PizzaApiService Integration Tests",
  () => {
    beforeAll(async () => {
      // Clear any existing session
      pizzaApiService.clearSession();
    });

    afterAll(() => {
      // Clean up session after tests
      pizzaApiService.clearSession();
    });

    it("should have a valid session", () => {
      expect(pizzaApiService.getSessionId()).toBeTruthy();
      expect(pizzaApiService.isSessionValid()).toBe(true);
    });

    it("should provide session statistics", () => {
      const stats = pizzaApiService.getSessionStats();
      expect(stats.sessionId).toBeTruthy();
      expect(stats.isValid).toBe(true);
      expect(stats.age).toBeGreaterThanOrEqual(0);
      expect(stats.expiresIn).toBeGreaterThan(0);
    });

    it("should validate session correctly", async () => {
      const result = await pizzaApiService.validateSession();
      expect(result.success).toBe(true);
      // Session might be valid or invalid depending on backend state
      expect(typeof result.data.isValid).toBe("boolean");
      expect(result.data.sessionId).toBeTruthy();
    });

    // Note: Actual API tests would require the backend to be running
    // and would test real API endpoints. These are skipped by default
    // to avoid requiring a running backend for unit tests.
  }
);

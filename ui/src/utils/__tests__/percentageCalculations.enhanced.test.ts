import { describe, it, expect } from "vitest";
import {
  calculateVotePercentages,
  formatPercentage,
  validatePercentages,
} from "../percentageCalculations";

describe("Percentage Calculations - Enhanced Edge Cases", () => {
  describe("calculateVotePercentages - Advanced Scenarios", () => {
    it("should handle extremely large vote counts", () => {
      const result = calculateVotePercentages(999999999, 1);

      expect(result.yes.votes).toBe(999999999);
      expect(result.yes.percentage).toBe(100); // Should round to 100%
      expect(result.no.votes).toBe(1);
      expect(result.no.percentage).toBe(0); // Should round to 0%
    });

    it("should handle precision edge cases", () => {
      // Test case where floating point precision matters
      const result = calculateVotePercentages(1, 3); // 25% vs 75%

      expect(result.yes.votes).toBe(1);
      expect(result.yes.percentage).toBe(25);
      expect(result.no.votes).toBe(3);
      expect(result.no.percentage).toBe(75);
      expect(result.yes.percentage + result.no.percentage).toBe(100);
    });

    it("should handle various rounding scenarios", () => {
      const testCases = [
        { yes: 1, no: 6, expectedYes: 14, expectedNo: 86 }, // 14.29% -> 14%, 85.71% -> 86%
        { yes: 2, no: 7, expectedYes: 22, expectedNo: 78 }, // 22.22% -> 22%, 77.78% -> 78%
        { yes: 5, no: 8, expectedYes: 38, expectedNo: 62 }, // 38.46% -> 38%, 61.54% -> 62%
        { yes: 11, no: 17, expectedYes: 39, expectedNo: 61 }, // 39.29% -> 39%, 60.71% -> 61%
      ];

      testCases.forEach(({ yes, no, expectedYes, expectedNo }) => {
        const result = calculateVotePercentages(yes, no);
        expect(result.yes.percentage).toBe(expectedYes);
        expect(result.no.percentage).toBe(expectedNo);

        // Total should be close to 100% (allowing for rounding)
        const total = result.yes.percentage + result.no.percentage;
        expect(total).toBeGreaterThanOrEqual(99);
        expect(total).toBeLessThanOrEqual(101);
      });
    });

    it("should handle negative vote counts gracefully", () => {
      // This shouldn't happen in normal operation, but test defensive programming
      const result = calculateVotePercentages(-5, 10);

      expect(result.yes.votes).toBe(-5);
      expect(result.yes.percentage).toBe(0); // Should clamp negative percentages
      expect(result.no.votes).toBe(10);
      expect(result.no.percentage).toBe(100);
    });

    it("should handle floating point vote counts", () => {
      // Edge case: what if vote counts aren't integers?
      const result = calculateVotePercentages(5.7, 4.3);

      expect(result.yes.votes).toBe(5.7);
      expect(result.no.votes).toBe(4.3);
      expect(result.yes.percentage).toBe(57); // 5.7/10 = 57%
      expect(result.no.percentage).toBe(43); // 4.3/10 = 43%
    });

    it("should maintain consistency across multiple calculations", () => {
      const testData = [
        [10, 5],
        [15, 7],
        [20, 12],
        [25, 18],
        [30, 25],
      ];

      testData.forEach(([yes, no]) => {
        const result1 = calculateVotePercentages(yes, no);
        const result2 = calculateVotePercentages(yes, no);

        // Results should be identical for same inputs
        expect(result1).toEqual(result2);

        // Percentages should be reasonable
        expect(result1.yes.percentage).toBeGreaterThanOrEqual(0);
        expect(result1.yes.percentage).toBeLessThanOrEqual(100);
        expect(result1.no.percentage).toBeGreaterThanOrEqual(0);
        expect(result1.no.percentage).toBeLessThanOrEqual(100);
      });
    });
  });

  describe("formatPercentage - Edge Cases", () => {
    it("should handle extreme values", () => {
      expect(formatPercentage(-999)).toBe("0%");
      expect(formatPercentage(999)).toBe("100%");
      expect(formatPercentage(Infinity)).toBe("100%");
      expect(formatPercentage(-Infinity)).toBe("0%");
    });

    it("should handle NaN values", () => {
      expect(formatPercentage(NaN)).toBe("0%");
      expect(formatPercentage(0 / 0)).toBe("0%");
    });

    it("should handle very small decimal values", () => {
      expect(formatPercentage(0.001)).toBe("0%");
      expect(formatPercentage(0.4)).toBe("0%");
      expect(formatPercentage(0.5)).toBe("1%");
      expect(formatPercentage(0.9)).toBe("1%");
    });

    it("should handle values very close to boundaries", () => {
      expect(formatPercentage(99.4)).toBe("99%");
      expect(formatPercentage(99.5)).toBe("100%");
      expect(formatPercentage(99.9)).toBe("100%");
      expect(formatPercentage(100.1)).toBe("100%");
    });

    it("should handle precision edge cases", () => {
      // Test floating point precision issues
      expect(formatPercentage(33.333333333333336)).toBe("33%");
      expect(formatPercentage(66.66666666666667)).toBe("67%");
      expect(formatPercentage(99.99999999999999)).toBe("100%");
    });
  });

  describe("validatePercentages - Comprehensive Validation", () => {
    it("should validate complex percentage distributions", () => {
      const validCases = [
        { yes: { votes: 0, percentage: 0 }, no: { votes: 0, percentage: 0 } },
        { yes: { votes: 1, percentage: 100 }, no: { votes: 0, percentage: 0 } },
        {
          yes: { votes: 50, percentage: 50 },
          no: { votes: 50, percentage: 50 },
        },
        {
          yes: { votes: 33, percentage: 33 },
          no: { votes: 67, percentage: 67 },
        },
        { yes: { votes: 1, percentage: 33 }, no: { votes: 2, percentage: 67 } }, // Rounding case
      ];

      validCases.forEach((testCase) => {
        expect(validatePercentages(testCase)).toBe(true);
      });
    });

    it("should reject invalid percentage distributions", () => {
      const invalidCases = [
        {
          yes: { votes: -1, percentage: 50 },
          no: { votes: 5, percentage: 50 },
        }, // Negative votes
        {
          yes: { votes: 5, percentage: -10 },
          no: { votes: 5, percentage: 50 },
        }, // Negative percentage
        {
          yes: { votes: 5, percentage: 150 },
          no: { votes: 5, percentage: 50 },
        }, // Over 100%
        { yes: { votes: 5, percentage: 30 }, no: { votes: 5, percentage: 30 } }, // Total 60%
        { yes: { votes: 5, percentage: 60 }, no: { votes: 5, percentage: 60 } }, // Total 120%
        { yes: { votes: 0, percentage: 50 }, no: { votes: 0, percentage: 50 } }, // 0 votes but percentages
      ];

      invalidCases.forEach((testCase) => {
        expect(validatePercentages(testCase)).toBe(false);
      });
    });

    it("should handle edge cases in validation", () => {
      // Test with floating point votes
      expect(
        validatePercentages({
          yes: { votes: 5.5, percentage: 55 },
          no: { votes: 4.5, percentage: 45 },
        })
      ).toBe(true);

      // Test with very small percentages
      expect(
        validatePercentages({
          yes: { votes: 1, percentage: 0 }, // Rounded down
          no: { votes: 999, percentage: 100 }, // Rounded up
        })
      ).toBe(true);
    });

    it("should validate percentage consistency with vote counts", () => {
      // Test cases where percentages don't match vote ratios
      const inconsistentCases = [
        {
          yes: { votes: 10, percentage: 90 },
          no: { votes: 10, percentage: 10 },
        }, // Should be 50/50
        { yes: { votes: 1, percentage: 75 }, no: { votes: 3, percentage: 25 } }, // Should be 25/75
        { yes: { votes: 0, percentage: 100 }, no: { votes: 5, percentage: 0 } }, // Impossible
      ];

      inconsistentCases.forEach((testCase) => {
        expect(validatePercentages(testCase)).toBe(false);
      });
    });

    it("should handle boundary conditions", () => {
      // Test exact boundary conditions
      expect(
        validatePercentages({
          yes: { votes: 0, percentage: 0 },
          no: { votes: 1, percentage: 100 },
        })
      ).toBe(true);

      expect(
        validatePercentages({
          yes: { votes: 1, percentage: 100 },
          no: { votes: 0, percentage: 0 },
        })
      ).toBe(true);

      // Test rounding boundaries
      expect(
        validatePercentages({
          yes: { votes: 1, percentage: 33 },
          no: { votes: 2, percentage: 67 },
        })
      ).toBe(true);
    });
  });

  describe("Integration Tests - Full Calculation Flow", () => {
    it("should maintain accuracy through complete calculation pipeline", () => {
      const testScenarios = [
        { yesVotes: 0, noVotes: 0 },
        { yesVotes: 1, noVotes: 0 },
        { yesVotes: 0, noVotes: 1 },
        { yesVotes: 1, noVotes: 1 },
        { yesVotes: 7, noVotes: 3 },
        { yesVotes: 33, noVotes: 67 },
        { yesVotes: 123, noVotes: 456 },
        { yesVotes: 999, noVotes: 1 },
      ];

      testScenarios.forEach(({ yesVotes, noVotes }) => {
        const result = calculateVotePercentages(yesVotes, noVotes);

        // Validate the result
        expect(validatePercentages(result)).toBe(true);

        // Check formatted percentages
        const formattedYes = formatPercentage(result.yes.percentage);
        const formattedNo = formatPercentage(result.no.percentage);

        expect(formattedYes).toMatch(/^\d+%$/);
        expect(formattedNo).toMatch(/^\d+%$/);

        // Verify vote counts are preserved
        expect(result.yes.votes).toBe(yesVotes);
        expect(result.no.votes).toBe(noVotes);
      });
    });

    it("should handle real-world voting patterns", () => {
      // Simulate realistic voting patterns
      const realWorldScenarios = [
        { description: "Early voting", yesVotes: 2, noVotes: 1 },
        { description: "Balanced voting", yesVotes: 15, noVotes: 17 },
        { description: "Clear preference", yesVotes: 45, noVotes: 12 },
        { description: "Overwhelming majority", yesVotes: 89, noVotes: 3 },
        { description: "Large participation", yesVotes: 234, noVotes: 156 },
      ];

      realWorldScenarios.forEach(({ description, yesVotes, noVotes }) => {
        const result = calculateVotePercentages(yesVotes, noVotes);

        // All results should be valid
        expect(validatePercentages(result), `Failed for ${description}`).toBe(
          true
        );

        // Percentages should sum to approximately 100%
        const total = result.yes.percentage + result.no.percentage;
        expect(
          total,
          `Total percentage for ${description}`
        ).toBeGreaterThanOrEqual(99);
        expect(
          total,
          `Total percentage for ${description}`
        ).toBeLessThanOrEqual(101);

        // No percentage should be negative or over 100
        expect(result.yes.percentage).toBeGreaterThanOrEqual(0);
        expect(result.yes.percentage).toBeLessThanOrEqual(100);
        expect(result.no.percentage).toBeGreaterThanOrEqual(0);
        expect(result.no.percentage).toBeLessThanOrEqual(100);
      });
    });

    it("should handle concurrent calculation consistency", () => {
      // Test that multiple concurrent calculations produce consistent results
      const yesVotes = 42;
      const noVotes = 58;

      const results = Array.from({ length: 100 }, () =>
        calculateVotePercentages(yesVotes, noVotes)
      );

      // All results should be identical
      const firstResult = results[0];
      results.forEach((result, index) => {
        expect(result, `Result ${index} differs from first result`).toEqual(
          firstResult
        );
      });

      // All results should be valid
      results.forEach((result, index) => {
        expect(validatePercentages(result), `Result ${index} is invalid`).toBe(
          true
        );
      });
    });

    it("should handle stress testing with random data", () => {
      // Generate random test cases
      for (let i = 0; i < 1000; i++) {
        const yesVotes = Math.floor(Math.random() * 1000);
        const noVotes = Math.floor(Math.random() * 1000);

        const result = calculateVotePercentages(yesVotes, noVotes);

        // Basic sanity checks
        expect(result.yes.votes).toBe(yesVotes);
        expect(result.no.votes).toBe(noVotes);
        expect(result.yes.percentage).toBeGreaterThanOrEqual(0);
        expect(result.yes.percentage).toBeLessThanOrEqual(100);
        expect(result.no.percentage).toBeGreaterThanOrEqual(0);
        expect(result.no.percentage).toBeLessThanOrEqual(100);

        // Should pass validation (allowing for edge cases)
        if (yesVotes > 0 || noVotes > 0) {
          expect(validatePercentages(result)).toBe(true);
        }
      }
    });
  });
});

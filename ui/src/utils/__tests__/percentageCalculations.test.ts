import { describe, it, expect } from "vitest";
import {
  calculateVotePercentages,
  formatPercentage,
  validatePercentages,
} from "../percentageCalculations";

describe("Percentage Calculations", () => {
  describe("calculateVotePercentages", () => {
    it("should handle 0 total votes correctly", () => {
      const result = calculateVotePercentages(0, 0);

      expect(result.yes.votes).toBe(0);
      expect(result.yes.percentage).toBe(0);
      expect(result.no.votes).toBe(0);
      expect(result.no.percentage).toBe(0);
    });

    it("should calculate 100% for single option with votes", () => {
      const result = calculateVotePercentages(5, 0);

      expect(result.yes.votes).toBe(5);
      expect(result.yes.percentage).toBe(100);
      expect(result.no.votes).toBe(0);
      expect(result.no.percentage).toBe(0);
    });

    it("should calculate 50/50 split correctly", () => {
      const result = calculateVotePercentages(5, 5);

      expect(result.yes.votes).toBe(5);
      expect(result.yes.percentage).toBe(50);
      expect(result.no.votes).toBe(5);
      expect(result.no.percentage).toBe(50);
    });

    it("should round percentages correctly (33.33% -> 33%)", () => {
      const result = calculateVotePercentages(1, 2);

      expect(result.yes.votes).toBe(1);
      expect(result.yes.percentage).toBe(33);
      expect(result.no.votes).toBe(2);
      expect(result.no.percentage).toBe(67);
    });

    it("should handle 70/30 split correctly", () => {
      const result = calculateVotePercentages(7, 3);

      expect(result.yes.votes).toBe(7);
      expect(result.yes.percentage).toBe(70);
      expect(result.no.votes).toBe(3);
      expect(result.no.percentage).toBe(30);
    });

    it("should handle rounding edge cases", () => {
      // 1 out of 3 = 33.33%, 2 out of 3 = 66.67%
      const result = calculateVotePercentages(1, 2);

      expect(result.yes.percentage).toBe(33);
      expect(result.no.percentage).toBe(67);

      // Total should be close to 100% (allowing for rounding)
      expect(result.yes.percentage + result.no.percentage).toBe(100);
    });
  });

  describe("formatPercentage", () => {
    it("should format valid percentages correctly", () => {
      expect(formatPercentage(0)).toBe("0%");
      expect(formatPercentage(50)).toBe("50%");
      expect(formatPercentage(100)).toBe("100%");
      expect(formatPercentage(33.7)).toBe("34%");
    });

    it("should clamp percentages to 0-100 range", () => {
      expect(formatPercentage(-5)).toBe("0%");
      expect(formatPercentage(105)).toBe("100%");
      expect(formatPercentage(-0.1)).toBe("0%");
      expect(formatPercentage(100.1)).toBe("100%");
    });

    it("should round fractional percentages", () => {
      expect(formatPercentage(33.4)).toBe("33%");
      expect(formatPercentage(33.5)).toBe("34%");
      expect(formatPercentage(66.7)).toBe("67%");
    });
  });

  describe("validatePercentages", () => {
    it("should validate correct percentage results", () => {
      const validResult = {
        yes: { votes: 7, percentage: 70 },
        no: { votes: 3, percentage: 30 },
      };

      expect(validatePercentages(validResult)).toBe(true);
    });

    it("should reject negative votes", () => {
      const invalidResult = {
        yes: { votes: -1, percentage: 50 },
        no: { votes: 5, percentage: 50 },
      };

      expect(validatePercentages(invalidResult)).toBe(false);
    });

    it("should reject invalid percentage ranges", () => {
      const invalidResult = {
        yes: { votes: 5, percentage: 150 },
        no: { votes: 3, percentage: 30 },
      };

      expect(validatePercentages(invalidResult)).toBe(false);
    });

    it("should validate zero vote scenarios", () => {
      const zeroVoteResult = {
        yes: { votes: 0, percentage: 0 },
        no: { votes: 0, percentage: 0 },
      };

      expect(validatePercentages(zeroVoteResult)).toBe(true);
    });

    it("should allow small rounding differences in total percentage", () => {
      // 33% + 67% = 100% (valid)
      const validResult = {
        yes: { votes: 1, percentage: 33 },
        no: { votes: 2, percentage: 67 },
      };

      expect(validatePercentages(validResult)).toBe(true);
    });

    it("should reject large discrepancies in total percentage", () => {
      // 40% + 40% = 80% (invalid, should be closer to 100%)
      const invalidResult = {
        yes: { votes: 5, percentage: 40 },
        no: { votes: 5, percentage: 40 },
      };

      expect(validatePercentages(invalidResult)).toBe(false);
    });
  });
});

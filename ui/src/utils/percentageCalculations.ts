/**
 * Utility functions for calculating vote percentages
 */

export interface VoteData {
  votes: number;
  percentage: number;
}

export interface PercentageCalculationResult {
  yes: VoteData;
  no: VoteData;
}

/**
 * Calculate vote percentages for yes/no options
 * Handles edge cases like 0 total votes and ensures proper rounding
 */
export const calculateVotePercentages = (
  yesVotes: number,
  noVotes: number
): PercentageCalculationResult => {
  const totalVotes = yesVotes + noVotes;

  // Handle edge case of 0 total votes
  if (totalVotes === 0) {
    return {
      yes: { votes: 0, percentage: 0 },
      no: { votes: 0, percentage: 0 },
    };
  }

  // Calculate percentages with proper rounding
  const yesPercentage = Math.round((yesVotes / totalVotes) * 100);
  const noPercentage = Math.round((noVotes / totalVotes) * 100);

  return {
    yes: { votes: yesVotes, percentage: yesPercentage },
    no: { votes: noVotes, percentage: noPercentage },
  };
};

/**
 * Format percentage for display
 * Ensures percentage is within 0-100 range and properly formatted
 */
export const formatPercentage = (percentage: number): string => {
  const clampedPercentage = Math.max(0, Math.min(100, Math.round(percentage)));
  return `${clampedPercentage}%`;
};

/**
 * Validate percentage calculation results
 * Useful for debugging and ensuring data integrity
 */
export const validatePercentages = (
  result: PercentageCalculationResult
): boolean => {
  const { yes, no } = result;

  // Check that votes are non-negative
  if (yes.votes < 0 || no.votes < 0) {
    return false;
  }

  // Check that percentages are within valid range
  if (
    yes.percentage < 0 ||
    yes.percentage > 100 ||
    no.percentage < 0 ||
    no.percentage > 100
  ) {
    return false;
  }

  // For non-zero votes, percentages should add up to approximately 100%
  // (allowing for rounding differences)
  const totalVotes = yes.votes + no.votes;
  if (totalVotes > 0) {
    const totalPercentage = yes.percentage + no.percentage;
    if (Math.abs(totalPercentage - 100) > 1) {
      return false;
    }
  }

  return true;
};

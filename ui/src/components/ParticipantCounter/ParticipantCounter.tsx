import React, { useMemo, useCallback } from "react";
import { useConnectionStore } from "../../stores/connectionStore";
import { usePollStore } from "../../stores/pollStore";
import { useVotingStore } from "../../stores/votingStore";

interface ParticipantCounterProps {
  className?: string;
  showTotalVotes?: boolean;
  showEngagementMetrics?: boolean;
  showActivityIndicator?: boolean;
  compact?: boolean;
  pollId?: string;
}

/**
 * ParticipantCounter Component
 *
 * Displays active participant count with real-time updates and engagement metrics:
 * - Shows number of active participants
 * - Updates in real-time when users join or leave
 * - Displays engagement metrics (total votes, active users)
 * - Visual indicators for voting activity levels
 *
 * Requirements: 4.4, 9.1, 9.2, 9.4
 */
export const ParticipantCounter: React.FC<ParticipantCounterProps> = ({
  className = "",
  showTotalVotes = true,
  showEngagementMetrics = true,
  showActivityIndicator = true,
  compact = false,
  pollId,
}) => {
  // Store selectors
  const { participantCount, isConnected } = useConnectionStore();
  const { currentPoll, getTotalVotes } = usePollStore();
  const { isVoting, hasPendingVotes } = useVotingStore();

  // Get poll data - use provided pollId or current poll
  const poll = currentPoll;
  const totalVotes = poll ? getTotalVotes(poll.id) : 0;

  // Calculate engagement metrics
  const engagementMetrics = useMemo(() => {
    if (!poll || participantCount === 0) {
      return {
        participationRate: 0,
        averageVotesPerParticipant: 0,
        activityLevel: "inactive" as const,
      };
    }

    const participationRate = Math.min(
      (totalVotes / participantCount) * 100,
      100
    );
    const averageVotesPerParticipant = totalVotes / participantCount;

    // Determine activity level based on participation rate and recent activity
    let activityLevel: "inactive" | "low" | "moderate" | "high" = "inactive";

    if (participationRate >= 80) {
      activityLevel = "high";
    } else if (participationRate >= 50) {
      activityLevel = "moderate";
    } else if (participationRate >= 20) {
      activityLevel = "low";
    }

    return {
      participationRate,
      averageVotesPerParticipant,
      activityLevel,
    };
  }, [poll, participantCount, totalVotes]);

  // Get activity indicator styling
  const getActivityIndicator = useCallback(() => {
    const { activityLevel } = engagementMetrics;
    const hasCurrentActivity = isVoting || hasPendingVotes();

    switch (activityLevel) {
      case "high":
        return {
          color: "text-green-600",
          bgColor: "bg-green-100",
          dotColor: "bg-green-500",
          icon: "🔥",
          label: "High Activity",
        };
      case "moderate":
        return {
          color: "text-blue-600",
          bgColor: "bg-blue-100",
          dotColor: "bg-blue-500",
          icon: "📊",
          label: "Active",
        };
      case "low":
        return {
          color: "text-yellow-600",
          bgColor: "bg-yellow-100",
          dotColor: "bg-yellow-500",
          icon: "📈",
          label: "Some Activity",
        };
      default:
        return {
          color: "text-gray-600",
          bgColor: "bg-gray-100",
          dotColor: "bg-gray-400",
          icon: "💤",
          label: "Quiet",
        };
    }
  }, [engagementMetrics, isVoting, hasPendingVotes]);

  // Format numbers for display
  const formatNumber = useCallback((num: number): string => {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(1)}M`;
    } else if (num >= 1000) {
      return `${(num / 1000).toFixed(1)}K`;
    }
    return num.toString();
  }, []);

  // Format percentage for display
  const formatPercentage = useCallback((percentage: number): string => {
    return `${Math.round(percentage)}%`;
  }, []);

  const activityIndicator = getActivityIndicator();

  // Render compact version
  if (compact) {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        {/* Participant count */}
        <div className="flex items-center gap-1 text-sm">
          <span className="text-lg" role="img" aria-label="participants">
            👥
          </span>
          <span className={isConnected ? "text-gray-900" : "text-gray-500"}>
            {formatNumber(participantCount)}
          </span>
        </div>

        {/* Total votes (if enabled) */}
        {showTotalVotes && totalVotes > 0 && (
          <div className="flex items-center gap-1 text-sm text-gray-600">
            <span className="text-lg" role="img" aria-label="votes">
              🗳️
            </span>
            <span>{formatNumber(totalVotes)}</span>
          </div>
        )}

        {/* Activity indicator */}
        {showActivityIndicator && isConnected && (
          <div
            className={`w-2 h-2 rounded-full ${activityIndicator.dotColor} ${
              isVoting ? "animate-pulse" : ""
            }`}
            title={activityIndicator.label}
          />
        )}
      </div>
    );
  }

  // Render full version
  return (
    <div
      className={`p-4 rounded-lg border ${
        isConnected ? "bg-white border-gray-200" : "bg-gray-50 border-gray-300"
      } ${className}`}
    >
      {/* Header with activity indicator */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-900">Participation</h3>
        {showActivityIndicator && isConnected && (
          <div className="flex items-center gap-2">
            <span className="text-sm" role="img" aria-label="activity level">
              {activityIndicator.icon}
            </span>
            <span className={`text-xs font-medium ${activityIndicator.color}`}>
              {activityIndicator.label}
            </span>
            <div
              className={`w-2 h-2 rounded-full ${activityIndicator.dotColor} ${
                isVoting ? "animate-pulse" : ""
              }`}
            />
          </div>
        )}
      </div>

      {/* Main metrics */}
      <div className="grid grid-cols-2 gap-4 mb-3">
        {/* Active participants */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <span className="text-2xl" role="img" aria-label="participants">
              👥
            </span>
          </div>
          <div
            className={`text-2xl font-bold ${
              isConnected ? "text-gray-900" : "text-gray-500"
            }`}
          >
            {formatNumber(participantCount)}
          </div>
          <div className="text-xs text-gray-600">
            Active {participantCount === 1 ? "User" : "Users"}
          </div>
        </div>

        {/* Total votes */}
        {showTotalVotes && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <span className="text-2xl" role="img" aria-label="votes">
                🗳️
              </span>
            </div>
            <div className="text-2xl font-bold text-gray-900">
              {formatNumber(totalVotes)}
            </div>
            <div className="text-xs text-gray-600">
              Total {totalVotes === 1 ? "Vote" : "Votes"}
            </div>
          </div>
        )}
      </div>

      {/* Engagement metrics */}
      {showEngagementMetrics && isConnected && participantCount > 0 && (
        <div className="space-y-2 pt-3 border-t border-gray-100">
          {/* Participation rate */}
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Participation Rate</span>
            <span className="font-medium text-gray-900">
              {formatPercentage(engagementMetrics.participationRate)}
            </span>
          </div>

          {/* Participation rate bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-300 ${
                engagementMetrics.activityLevel === "high"
                  ? "bg-green-500"
                  : engagementMetrics.activityLevel === "moderate"
                  ? "bg-blue-500"
                  : engagementMetrics.activityLevel === "low"
                  ? "bg-yellow-500"
                  : "bg-gray-400"
              }`}
              style={{
                width: `${Math.min(engagementMetrics.participationRate, 100)}%`,
              }}
            />
          </div>

          {/* Average votes per participant */}
          {totalVotes > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Avg. Votes/User</span>
              <span className="font-medium text-gray-900">
                {engagementMetrics.averageVotesPerParticipant.toFixed(1)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Connection status indicator */}
      {!isConnected && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            <span>Offline - counts may be outdated</span>
          </div>
        </div>
      )}

      {/* Current activity indicator */}
      {(isVoting || hasPendingVotes()) && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-2 text-sm">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-blue-600">
              {isVoting ? "Voting in progress..." : "Votes pending..."}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParticipantCounter;

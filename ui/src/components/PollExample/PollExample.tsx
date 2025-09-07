import React from "react";
import { usePollData } from "../../hooks/usePollData";

interface PollExampleProps {
  pollId: string;
}

export const PollExample: React.FC<PollExampleProps> = ({ pollId }) => {
  const {
    poll,
    isLoading,
    error,
    currentVote,
    isVoting,
    isConnected,
    participantCount,
    connectionStatus,
    vote,
    getVoteCountWithOptimistic,
    getPercentageWithOptimistic,
  } = usePollData(pollId);

  if (isLoading) {
    return <div className="p-4">Loading poll...</div>;
  }

  if (error) {
    return <div className="p-4 text-red-600">Error: {error}</div>;
  }

  if (!poll) {
    return <div className="p-4">No poll data available</div>;
  }

  return (
    <div className="p-6 max-w-md mx-auto bg-white rounded-lg shadow-md">
      {/* Connection Status */}
      <div
        className={`mb-4 p-2 rounded text-sm ${
          isConnected
            ? "bg-green-100 text-green-800"
            : "bg-red-100 text-red-800"
        }`}
      >
        {connectionStatus}
      </div>

      {/* Poll Title */}
      <h2 className="text-xl font-bold mb-4">{poll.title}</h2>

      {/* Poll Description */}
      {poll.description && (
        <p className="text-gray-600 mb-4">{poll.description}</p>
      )}

      {/* Poll Options */}
      <div className="space-y-3">
        {poll.options.map((option) => {
          const voteCount = getVoteCountWithOptimistic(option.id);
          const percentage = getPercentageWithOptimistic(option.id);
          const isSelected = currentVote === option.id;
          const isOptimistic = voteCount > option.votes;

          return (
            <div key={option.id} className="border rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{option.text}</span>
                <span
                  className={`text-sm ${
                    isOptimistic ? "text-blue-600" : "text-gray-600"
                  }`}
                >
                  {voteCount} votes
                  {isOptimistic && " (pending)"}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    isSelected ? "bg-blue-600" : "bg-gray-400"
                  }`}
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  {percentage.toFixed(1)}%
                </span>

                <button
                  onClick={() => vote(option.id)}
                  disabled={isVoting || !isConnected}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    isSelected
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  } ${
                    isVoting || !isConnected
                      ? "opacity-50 cursor-not-allowed"
                      : "cursor-pointer"
                  }`}
                >
                  {isVoting && currentVote === option.id ? "Voting..." : "Vote"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Poll Stats */}
      <div className="mt-4 pt-4 border-t text-sm text-gray-600">
        <div className="flex justify-between">
          <span>Total votes: {poll.totalVotes}</span>
          <span>Participants: {participantCount}</span>
        </div>
      </div>
    </div>
  );
};

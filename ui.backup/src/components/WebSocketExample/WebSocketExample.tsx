import React from "react";
import {
  useWebSocket,
  usePollSubscription,
  useVoting,
  useConnectionStatus,
} from "../../hooks";

interface WebSocketExampleProps {
  pollId?: string;
}

/**
 * Example component demonstrating WebSocket integration
 * This shows how to use the new hooks for real-time functionality
 */
export const WebSocketExample: React.FC<WebSocketExampleProps> = ({
  pollId = "example-poll",
}) => {
  // Connection management
  const { isConnected, connect, disconnect } = useWebSocket(true);

  // Connection status with detailed information
  const {
    statusMessage,
    connectionQuality,
    participantCount,
    manualReconnect,
    canPerformRealtimeActions,
  } = useConnectionStatus();

  // Poll subscription for real-time updates
  const { poll, loading, error, joinPoll, leavePoll, requestSync } =
    usePollSubscription(pollId);

  // Voting functionality
  const {
    currentVote,
    isVoting,
    castVote,
    changeVote,
    canVote,
    hasPendingVotes,
  } = useVoting(pollId);

  const handleVote = (optionId: string) => {
    if (canVote()) {
      if (currentVote && currentVote !== optionId) {
        changeVote(optionId);
      } else {
        castVote(optionId);
      }
    }
  };

  const getConnectionStatusColor = () => {
    switch (connectionQuality) {
      case "good":
        return "text-green-600";
      case "poor":
        return "text-yellow-600";
      case "offline":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">WebSocket Integration Example</h2>

      {/* Connection Status */}
      <div className="mb-6 p-4 border rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Connection Status</h3>
        <div className="space-y-2">
          <div className={`font-medium ${getConnectionStatusColor()}`}>
            {statusMessage}
          </div>
          <div className="text-sm text-gray-600">
            Quality: <span className="capitalize">{connectionQuality}</span>
            {participantCount > 0 && (
              <span className="ml-4">Participants: {participantCount}</span>
            )}
          </div>
          {hasPendingVotes() && (
            <div className="text-sm text-orange-600">
              ⏳ You have pending votes that will be sent when reconnected
            </div>
          )}
        </div>

        {/* Connection Controls */}
        <div className="mt-3 space-x-2">
          {!isConnected && (
            <button
              onClick={manualReconnect}
              className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
            >
              Reconnect
            </button>
          )}
          {isConnected && (
            <button
              onClick={disconnect}
              className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
            >
              Disconnect
            </button>
          )}
          <button
            onClick={requestSync}
            disabled={!canPerformRealtimeActions}
            className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600 disabled:opacity-50"
          >
            Sync Data
          </button>
        </div>
      </div>

      {/* Poll Controls */}
      <div className="mb-6 p-4 border rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Poll Controls</h3>
        <div className="space-x-2">
          <button
            onClick={() => joinPoll(pollId)}
            className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
          >
            Join Poll
          </button>
          <button
            onClick={() => leavePoll()}
            className="px-3 py-1 bg-orange-500 text-white rounded text-sm hover:bg-orange-600"
          >
            Leave Poll
          </button>
        </div>
      </div>

      {/* Poll Data */}
      <div className="mb-6 p-4 border rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Poll Data</h3>

        {loading && <div className="text-gray-600">Loading poll data...</div>}

        {error && <div className="text-red-600 mb-2">Error: {error}</div>}

        {poll ? (
          <div>
            <h4 className="font-medium mb-2">{poll.title}</h4>
            {poll.description && (
              <p className="text-gray-600 mb-3">{poll.description}</p>
            )}

            <div className="space-y-2">
              {poll.options.map((option) => (
                <div
                  key={option.id}
                  className="flex items-center justify-between p-2 border rounded"
                >
                  <div className="flex items-center space-x-2">
                    <span>{option.icon}</span>
                    <span>{option.text}</span>
                    {currentVote === option.id && (
                      <span className="text-blue-600 text-sm">(Your vote)</span>
                    )}
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-sm text-gray-600">
                      {option.votes} votes ({option.percentage.toFixed(1)}%)
                    </div>

                    <button
                      onClick={() => handleVote(option.id)}
                      disabled={!canVote() || isVoting}
                      className={`px-3 py-1 rounded text-sm ${
                        currentVote === option.id
                          ? "bg-blue-500 text-white"
                          : "bg-gray-200 hover:bg-gray-300"
                      } disabled:opacity-50`}
                    >
                      {isVoting && currentVote === option.id
                        ? "Voting..."
                        : "Vote"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 text-sm text-gray-600">
              Total votes: {poll.totalVotes}
            </div>
          </div>
        ) : (
          <div className="text-gray-600">No poll data available</div>
        )}
      </div>

      {/* Debug Information */}
      <div className="p-4 border rounded-lg bg-gray-50">
        <h3 className="text-lg font-semibold mb-2">Debug Information</h3>
        <div className="text-sm space-y-1">
          <div>Connected: {isConnected ? "Yes" : "No"}</div>
          <div>
            Can perform realtime actions:{" "}
            {canPerformRealtimeActions ? "Yes" : "No"}
          </div>
          <div>Current vote: {currentVote || "None"}</div>
          <div>Is voting: {isVoting ? "Yes" : "No"}</div>
          <div>Can vote: {canVote() ? "Yes" : "No"}</div>
          <div>Has pending votes: {hasPendingVotes() ? "Yes" : "No"}</div>
        </div>
      </div>
    </div>
  );
};

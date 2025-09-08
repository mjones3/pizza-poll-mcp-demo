import React, { useState } from "react";
import { useOfflineSupport } from "../../hooks/useOfflineSupport";
import { QueuedVote } from "../../stores/types";

interface ConflictResolutionProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

export const ConflictResolution: React.FC<ConflictResolutionProps> = ({
  isOpen,
  onClose,
  className = "",
}) => {
  const { conflictedVotes, resolveConflict } = useOfflineSupport();
  const [resolvingVotes, setResolvingVotes] = useState<Set<string>>(new Set());

  if (!isOpen || conflictedVotes.length === 0) {
    return null;
  }

  const handleResolveConflict = async (
    vote: QueuedVote,
    resolution: "keep" | "discard"
  ) => {
    setResolvingVotes((prev) => new Set(prev).add(vote.id));

    try {
      await resolveConflict(vote, resolution);
    } catch (error) {
      console.error("Failed to resolve conflict:", error);
      // Could show error toast here
    } finally {
      setResolvingVotes((prev) => {
        const newSet = new Set(prev);
        newSet.delete(vote.id);
        return newSet;
      });
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div
        className={`bg-white rounded-lg shadow-xl max-w-md w-full mx-4 ${className}`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Resolve Vote Conflicts
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          <p className="text-sm text-gray-600 mb-4">
            The following votes were made while offline and conflict with votes
            made by others. Choose whether to keep or discard each vote.
          </p>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {conflictedVotes.map((vote) => (
              <div
                key={vote.id}
                className="border border-gray-200 rounded-lg p-3 bg-gray-50"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      Vote for Option {vote.optionId}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Made offline at {formatTimestamp(vote.timestamp)}
                    </p>
                    {vote.retryCount > 0 && (
                      <p className="text-xs text-orange-600 mt-1">
                        Retry attempts: {vote.retryCount}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex space-x-2 mt-3">
                  <button
                    onClick={() => handleResolveConflict(vote, "keep")}
                    disabled={resolvingVotes.has(vote.id)}
                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white text-xs py-2 px-3 rounded font-medium"
                  >
                    {resolvingVotes.has(vote.id) ? "Resolving..." : "Keep Vote"}
                  </button>
                  <button
                    onClick={() => handleResolveConflict(vote, "discard")}
                    disabled={resolvingVotes.has(vote.id)}
                    className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white text-xs py-2 px-3 rounded font-medium"
                  >
                    {resolvingVotes.has(vote.id)
                      ? "Resolving..."
                      : "Discard Vote"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {conflictedVotes.length === 0 && (
            <div className="text-center py-8">
              <svg
                className="mx-auto h-12 w-12 text-green-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 48 48"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="mt-2 text-sm text-gray-600">
                All conflicts resolved!
              </p>
              <button
                onClick={onClose}
                className="mt-3 bg-blue-600 hover:bg-blue-700 text-white text-sm py-2 px-4 rounded font-medium"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

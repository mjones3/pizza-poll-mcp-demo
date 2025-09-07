import React, { ReactNode } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { useVotingStore } from "../../stores/votingStore";

interface VotingErrorBoundaryProps {
  children: ReactNode;
}

export const VotingErrorBoundary: React.FC<VotingErrorBoundaryProps> = ({
  children,
}) => {
  const { clearOptimisticVotes, clearPendingVotes } = useVotingStore();

  const handleVotingError = (error: Error) => {
    console.error("Voting component error:", error);

    // Clear any pending votes that might be causing issues
    clearOptimisticVotes();
    clearPendingVotes();

    // Log voting-specific error details
    const errorData = {
      type: "VOTING_COMPONENT_ERROR",
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
    };

    console.error("Voting Error Data:", errorData);
  };

  const fallbackUI = (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4 m-4">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <svg
            className="h-5 w-5 text-red-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
            />
          </svg>
        </div>
        <div className="ml-3">
          <h3 className="text-sm font-medium text-red-800">
            Voting System Error
          </h3>
          <div className="mt-2 text-sm text-red-700">
            <p>
              There was a problem with the voting system. Your votes may not
              have been recorded properly.
            </p>
            <p className="mt-1">
              Please refresh the page to see the current poll results and try
              voting again.
            </p>
          </div>
          <div className="mt-3 space-x-2">
            <button
              onClick={() => window.location.reload()}
              className="bg-red-100 text-red-800 px-3 py-1 rounded text-sm hover:bg-red-200 transition-colors"
            >
              Refresh Page
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <ErrorBoundary fallback={fallbackUI} onError={handleVotingError}>
      {children}
    </ErrorBoundary>
  );
};

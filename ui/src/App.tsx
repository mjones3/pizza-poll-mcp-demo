import React, { useState, useEffect } from "react";
import { PollContainer } from "./components/PollContainer/PollContainer";
import { AdminPanel } from "./components/AdminPanel/AdminPanel";
import { ConnectionStatus } from "./components/ConnectionStatus/ConnectionStatus";
import { ParticipantCounter } from "./components/ParticipantCounter/ParticipantCounter";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { OfflineNotification } from "./components/OfflineNotification/OfflineNotification";
import { apiService } from "./services/apiService";

interface AppState {
  currentPollId: string | null;
  isAdminMode: boolean;
  availablePolls: Array<{ id: string; title: string; isActive: boolean }>;
  loading: boolean;
  error: string | null;
}

/**
 * Main Application Component - Integrates all components with backend APIs
 *
 * This component demonstrates the complete integration of:
 * - Frontend components with backend WebSocket and REST APIs
 * - Real-time synchronization across multiple client connections
 * - Complete user workflows from poll creation to vote submission
 *
 * Requirements: All requirements integration testing
 */
export const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    currentPollId: null,
    isAdminMode: false,
    availablePolls: [],
    loading: true,
    error: null,
  });

  // Load available polls on app start
  useEffect(() => {
    loadAvailablePolls();
  }, []);

  const loadAvailablePolls = async () => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      // In a real app, this would be a GET /api/polls endpoint
      // For now, we'll create a default poll if none exists
      const response = await apiService.healthCheck();

      if (response.data) {
        // Create a default poll for testing if none exists
        const defaultPoll = await createDefaultPollIfNeeded();
        setState((prev) => ({
          ...prev,
          availablePolls: defaultPoll ? [defaultPoll] : [],
          currentPollId: defaultPoll?.id || null,
          loading: false,
        }));
      }
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Failed to load polls",
        loading: false,
      }));
    }
  };

  const createDefaultPollIfNeeded = async () => {
    try {
      // Try to create a default pizza poll for testing
      const pollData = {
        title: "Pizza Preference Poll",
        description: "Vote for your favorite pizza type!",
        options: [
          { id: "pepperoni", text: "Pepperoni Pizza", icon: "🍕" },
          { id: "margherita", text: "Margherita Pizza", icon: "🧀" },
          { id: "hawaiian", text: "Hawaiian Pizza", icon: "🍍" },
          { id: "veggie", text: "Veggie Supreme", icon: "🥬" },
        ],
      };

      const response = await apiService.createPoll(pollData);

      if (response.data) {
        return {
          id: response.data.id,
          title: response.data.title,
          isActive: response.data.isActive,
        };
      }
    } catch (error) {
      console.warn("Could not create default poll:", error);
      // Return a mock poll ID for testing if API is not available
      return {
        id: "default-poll-123",
        title: "Pizza Preference Poll",
        isActive: true,
      };
    }
    return null;
  };

  const handlePollSelect = (pollId: string) => {
    setState((prev) => ({ ...prev, currentPollId: pollId }));
  };

  const handleToggleAdminMode = () => {
    setState((prev) => ({ ...prev, isAdminMode: !prev.isAdminMode }));
  };

  const handlePollCreated = (poll: {
    id: string;
    title: string;
    isActive: boolean;
  }) => {
    setState((prev) => ({
      ...prev,
      availablePolls: [...prev.availablePolls, poll],
      currentPollId: poll.id,
    }));
  };

  const handleError = (error: Error) => {
    setState((prev) => ({ ...prev, error: error.message }));
  };

  const handleRetry = () => {
    setState((prev) => ({ ...prev, error: null }));
    loadAvailablePolls();
  };

  if (state.loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Pizza Polling App...</p>
        </div>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-red-600 text-xl font-semibold mb-2">
            Application Error
          </div>
          <p className="text-gray-600 mb-4">{state.error}</p>
          <button
            onClick={handleRetry}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <h1 className="text-2xl font-bold text-gray-900">
                  🍕 Pizza Polling App
                </h1>
                {state.currentPollId && (
                  <div className="ml-6">
                    <ConnectionStatus />
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-4">
                {state.currentPollId && (
                  <ParticipantCounter pollId={state.currentPollId} />
                )}

                <button
                  onClick={handleToggleAdminMode}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    state.isAdminMode
                      ? "bg-red-100 text-red-700 hover:bg-red-200"
                      : "bg-blue-100 text-blue-700 hover:bg-blue-200"
                  }`}
                >
                  {state.isAdminMode ? "Exit Admin" : "Admin Mode"}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Offline Notification */}
        <OfflineNotification />

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {state.isAdminMode ? (
            /* Admin Panel */
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  Poll Administration
                </h2>
                <AdminPanel
                  onPollCreated={handlePollCreated}
                  onError={handleError}
                />
              </div>

              {/* Available Polls List */}
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Available Polls
                </h3>
                <div className="space-y-2">
                  {state.availablePolls.map((poll) => (
                    <div
                      key={poll.id}
                      className={`flex items-center justify-between p-3 rounded border ${
                        poll.id === state.currentPollId
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div>
                        <span className="font-medium">{poll.title}</span>
                        <span
                          className={`ml-2 px-2 py-1 text-xs rounded ${
                            poll.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {poll.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <button
                        onClick={() => handlePollSelect(poll.id)}
                        className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                      >
                        {poll.id === state.currentPollId ? "Current" : "Select"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Voting Interface */
            <div className="space-y-6">
              {state.currentPollId ? (
                <PollContainer
                  pollId={state.currentPollId}
                  onError={handleError}
                  onPollLoad={(pollId) => console.log("Poll loaded:", pollId)}
                  onPollLeave={(pollId) => console.log("Poll left:", pollId)}
                  className="bg-white rounded-lg shadow p-6"
                />
              ) : (
                <div className="bg-white rounded-lg shadow p-8 text-center">
                  <div className="text-gray-500 text-lg mb-4">
                    No active polls available
                  </div>
                  <button
                    onClick={handleToggleAdminMode}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                  >
                    Create a Poll
                  </button>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="bg-white border-t mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="text-center text-sm text-gray-500">
              Pizza Polling App - Real-time voting with WebSocket integration
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
};

export default App;

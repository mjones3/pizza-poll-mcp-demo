import React, { useState, useEffect, useCallback, useMemo } from "react";
import { apiService } from "../../services/apiService";
import { usePollStore } from "../../stores/pollStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { Poll, PollOption } from "../../stores/types";
import { Card } from "../Card/Card";
import { ProgressBarType } from "../ProgressBarType/ProgressBarType";

interface AdminPanelProps {
  className?: string;
  onPollCreated?: (poll: Poll) => void;
  onPollUpdated?: (poll: Poll) => void;
  onPollDeleted?: (pollId: string) => void;
  onError?: (error: Error) => void;
}

interface AdminState {
  isAuthenticated: boolean;
  authToken: string | null;
  currentView: "login" | "dashboard" | "create" | "edit";
  selectedPoll: Poll | null;
  polls: Poll[];
  isLoading: boolean;
  error: string | null;
}

interface PollFormData {
  title: string;
  description: string;
  options: Array<{
    id: string;
    text: string;
    icon: string;
  }>;
  isActive: boolean;
}

/**
 * AdminPanel - Administrative interface for poll management
 *
 * Features:
 * - Admin authentication and authorization
 * - Poll creation with real-time updates
 * - Poll option management
 * - Poll activation/deactivation controls
 * - Real-time poll monitoring
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */
export const AdminPanel: React.FC<AdminPanelProps> = ({
  className = "",
  onPollCreated,
  onPollUpdated,
  onPollDeleted,
  onError,
}) => {
  const [state, setState] = useState<AdminState>({
    isAuthenticated: false,
    authToken: null,
    currentView: "login",
    selectedPoll: null,
    polls: [],
    isLoading: false,
    error: null,
  });

  const [loginForm, setLoginForm] = useState({
    username: "",
    password: "",
  });

  const [pollForm, setPollForm] = useState<PollFormData>({
    title: "",
    description: "",
    options: [
      { id: "option1", text: "", icon: "🍕" },
      { id: "option2", text: "", icon: "🍕" },
    ],
    isActive: true,
  });

  const pollStore = usePollStore();
  const connectionStore = useConnectionStore();

  // Available emoji icons for poll options
  const availableIcons = [
    "🍕",
    "🍖",
    "🧀",
    "🍄",
    "🌶️",
    "🥓",
    "🍅",
    "🫒",
    "🌽",
    "🥬",
    "🍍",
    "🥕",
    "🧄",
    "🧅",
    "🥒",
    "🥑",
    "🍆",
    "🥦",
    "🌮",
    "🥪",
  ];

  // Check for existing auth token on mount
  useEffect(() => {
    const savedToken = localStorage.getItem("admin_token");
    if (savedToken) {
      setState((prev) => ({
        ...prev,
        authToken: savedToken,
        isAuthenticated: true,
        currentView: "dashboard",
      }));
      apiService.setAuthToken(savedToken);
      loadPolls();
    }
  }, []);

  // Load all polls for admin dashboard
  const loadPolls = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // For now, we'll use the existing getPoll endpoint for each poll
      // In a real implementation, there would be an admin-specific endpoint
      const response = await apiService.healthCheck();
      if (response.error) {
        throw new Error("Unable to connect to server");
      }

      // Mock loading polls - in real implementation, this would be an admin endpoint
      setState((prev) => ({
        ...prev,
        polls: [], // Will be populated by real API calls
        isLoading: false,
      }));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to load polls";
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        isLoading: false,
      }));
      onError?.(new Error(errorMessage));
    }
  }, [onError]);

  // Handle admin login
  const handleLogin = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        // For development, use simple credentials
        // In production, this would be a proper authentication endpoint
        if (
          loginForm.username === "admin" &&
          loginForm.password === "admin123"
        ) {
          const mockToken = `admin_${Date.now()}`;

          localStorage.setItem("admin_token", mockToken);
          apiService.setAuthToken(mockToken);

          setState((prev) => ({
            ...prev,
            isAuthenticated: true,
            authToken: mockToken,
            currentView: "dashboard",
            isLoading: false,
          }));

          await loadPolls();
        } else {
          throw new Error("Invalid credentials");
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Login failed";
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          isLoading: false,
        }));
      }
    },
    [loginForm, loadPolls]
  );

  // Handle logout
  const handleLogout = useCallback(() => {
    localStorage.removeItem("admin_token");
    apiService.clearAuthToken();
    setState({
      isAuthenticated: false,
      authToken: null,
      currentView: "login",
      selectedPoll: null,
      polls: [],
      isLoading: false,
      error: null,
    });
    setLoginForm({ username: "", password: "" });
  }, []);

  // Handle poll creation
  const handleCreatePoll = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const response = await apiService.createPoll({
          title: pollForm.title,
          description: pollForm.description,
          options: pollForm.options.filter((opt) => opt.text.trim() !== ""),
        });

        if (response.error) {
          throw new Error(response.error.message);
        }

        if (response.data) {
          const newPoll = {
            ...response.data,
            createdAt: new Date(response.data.createdAt),
            updatedAt: new Date(response.data.updatedAt),
          };

          setState((prev) => ({
            ...prev,
            polls: [newPoll, ...prev.polls],
            currentView: "dashboard",
            isLoading: false,
          }));

          // Reset form
          setPollForm({
            title: "",
            description: "",
            options: [
              { id: "option1", text: "", icon: "🍕" },
              { id: "option2", text: "", icon: "🍕" },
            ],
            isActive: true,
          });

          onPollCreated?.(newPoll);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to create poll";
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          isLoading: false,
        }));
        onError?.(new Error(errorMessage));
      }
    },
    [pollForm, onPollCreated, onError]
  );

  // Handle poll update
  const handleUpdatePoll = useCallback(
    async (pollId: string, updates: Partial<PollFormData>) => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const response = await apiService.updatePoll(pollId, updates);

        if (response.error) {
          throw new Error(response.error.message);
        }

        if (response.data) {
          const updatedPoll = {
            ...response.data,
            createdAt: new Date(response.data.createdAt),
            updatedAt: new Date(response.data.updatedAt),
          };

          setState((prev) => ({
            ...prev,
            polls: prev.polls.map((poll) =>
              poll.id === pollId ? updatedPoll : poll
            ),
            selectedPoll: updatedPoll,
            isLoading: false,
          }));

          onPollUpdated?.(updatedPoll);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to update poll";
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          isLoading: false,
        }));
        onError?.(new Error(errorMessage));
      }
    },
    [onPollUpdated, onError]
  );

  // Handle poll deletion
  const handleDeletePoll = useCallback(
    async (pollId: string) => {
      if (
        !confirm(
          "Are you sure you want to delete this poll? This action cannot be undone."
        )
      ) {
        return;
      }

      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const response = await apiService.deletePoll(pollId);

        if (response.error) {
          throw new Error(response.error.message);
        }

        setState((prev) => ({
          ...prev,
          polls: prev.polls.filter((poll) => poll.id !== pollId),
          selectedPoll:
            prev.selectedPoll?.id === pollId ? null : prev.selectedPoll,
          currentView: "dashboard",
          isLoading: false,
        }));

        onPollDeleted?.(pollId);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to delete poll";
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          isLoading: false,
        }));
        onError?.(new Error(errorMessage));
      }
    },
    [onPollDeleted, onError]
  );

  // Add new option to poll form
  const addPollOption = useCallback(() => {
    const newOptionId = `option${pollForm.options.length + 1}`;
    setPollForm((prev) => ({
      ...prev,
      options: [...prev.options, { id: newOptionId, text: "", icon: "🍕" }],
    }));
  }, [pollForm.options.length]);

  // Remove option from poll form
  const removePollOption = useCallback(
    (index: number) => {
      if (pollForm.options.length <= 2) return; // Minimum 2 options

      setPollForm((prev) => ({
        ...prev,
        options: prev.options.filter((_, i) => i !== index),
      }));
    },
    [pollForm.options.length]
  );

  // Update poll option
  const updatePollOption = useCallback(
    (index: number, field: keyof PollOption, value: string) => {
      setPollForm((prev) => ({
        ...prev,
        options: prev.options.map((option, i) =>
          i === index ? { ...option, [field]: value } : option
        ),
      }));
    },
    []
  );

  // Render login form
  const renderLoginForm = () => (
    <div className="max-w-md mx-auto bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-bold text-center mb-6">Admin Login</h2>

      {state.error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {state.error}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label
            htmlFor="username"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Username
          </label>
          <input
            type="text"
            id="username"
            value={loginForm.username}
            onChange={(e) =>
              setLoginForm((prev) => ({ ...prev, username: e.target.value }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
            disabled={state.isLoading}
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Password
          </label>
          <input
            type="password"
            id="password"
            value={loginForm.password}
            onChange={(e) =>
              setLoginForm((prev) => ({ ...prev, password: e.target.value }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
            disabled={state.isLoading}
          />
        </div>

        <button
          type="submit"
          disabled={state.isLoading}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {state.isLoading ? "Logging in..." : "Login"}
        </button>
      </form>

      <div className="mt-4 text-sm text-gray-600 text-center">
        <p>Development credentials:</p>
        <p>
          Username: <code className="bg-gray-100 px-1 rounded">admin</code>
        </p>
        <p>
          Password: <code className="bg-gray-100 px-1 rounded">admin123</code>
        </p>
      </div>
    </div>
  );

  // Render navigation
  const renderNavigation = () => (
    <div className="bg-white shadow-sm border-b border-gray-200 mb-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div className="flex space-x-8">
            <button
              onClick={() =>
                setState((prev) => ({ ...prev, currentView: "dashboard" }))
              }
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                state.currentView === "dashboard"
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() =>
                setState((prev) => ({ ...prev, currentView: "create" }))
              }
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                state.currentView === "create"
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Create Poll
            </button>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-600">
              Connected: {connectionStore.isConnected ? "✅" : "❌"}
            </div>
            <button
              onClick={handleLogout}
              className="text-sm text-red-600 hover:text-red-800 transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (!state.isAuthenticated) {
    return (
      <div className={`admin-panel ${className}`}>
        <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
          {renderLoginForm()}
        </div>
      </div>
    );
  }

  return (
    <div className={`admin-panel ${className}`}>
      {renderNavigation()}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {state.error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
            <div className="flex justify-between items-center">
              <span>{state.error}</span>
              <button
                onClick={() => setState((prev) => ({ ...prev, error: null }))}
                className="text-red-500 hover:text-red-700"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {state.currentView === "dashboard" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-3xl font-bold text-gray-900">
                Poll Dashboard
              </h1>
              <button
                onClick={() =>
                  setState((prev) => ({ ...prev, currentView: "create" }))
                }
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
              >
                Create New Poll
              </button>
            </div>

            {state.isLoading ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-3 text-gray-600">Loading polls...</span>
              </div>
            ) : state.polls.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-500 text-lg mb-4">
                  No polls created yet
                </div>
                <button
                  onClick={() =>
                    setState((prev) => ({ ...prev, currentView: "create" }))
                  }
                  className="bg-blue-600 text-white px-6 py-3 rounded-md hover:bg-blue-700 transition-colors"
                >
                  Create Your First Poll
                </button>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {state.polls.map((poll) => (
                  <div
                    key={poll.id}
                    className="bg-white rounded-lg shadow-md p-6"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-lg font-semibold text-gray-900 truncate">
                        {poll.title}
                      </h3>
                      <div className="flex items-center space-x-2">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${
                            poll.isActive
                              ? "bg-green-100 text-green-800"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {poll.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>

                    {poll.description && (
                      <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                        {poll.description}
                      </p>
                    )}

                    <div className="space-y-2 mb-4">
                      {poll.options.slice(0, 2).map((option) => (
                        <div
                          key={option.id}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="flex items-center">
                            <span className="mr-2">{option.icon}</span>
                            {option.text}
                          </span>
                          <span className="text-gray-500">
                            {option.votes} votes
                          </span>
                        </div>
                      ))}
                      {poll.options.length > 2 && (
                        <div className="text-xs text-gray-500">
                          +{poll.options.length - 2} more options
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center text-sm text-gray-500 mb-4">
                      <span>Total: {poll.totalVotes} votes</span>
                      <span>
                        Created: {poll.createdAt.toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex space-x-2">
                      <button
                        onClick={() =>
                          handleUpdatePoll(poll.id, {
                            isActive: !poll.isActive,
                          })
                        }
                        className={`flex-1 px-3 py-2 text-sm rounded-md transition-colors ${
                          poll.isActive
                            ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
                            : "bg-green-100 text-green-700 hover:bg-green-200"
                        }`}
                        disabled={state.isLoading}
                      >
                        {poll.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        onClick={() => {
                          setState((prev) => ({
                            ...prev,
                            selectedPoll: poll,
                            currentView: "edit",
                          }));
                          setPollForm({
                            title: poll.title,
                            description: poll.description || "",
                            options: poll.options.map((opt) => ({
                              id: opt.id,
                              text: opt.text,
                              icon: opt.icon,
                            })),
                            isActive: poll.isActive,
                          });
                        }}
                        className="px-3 py-2 text-sm bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeletePoll(poll.id)}
                        className="px-3 py-2 text-sm bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors"
                        disabled={state.isLoading}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(state.currentView === "create" || state.currentView === "edit") && (
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center mb-6">
              <button
                onClick={() =>
                  setState((prev) => ({ ...prev, currentView: "dashboard" }))
                }
                className="text-blue-600 hover:text-blue-800 mr-4"
              >
                ← Back to Dashboard
              </button>
              <h1 className="text-3xl font-bold text-gray-900">
                {state.currentView === "create"
                  ? "Create New Poll"
                  : "Edit Poll"}
              </h1>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <form
                onSubmit={
                  state.currentView === "edit"
                    ? (e) => {
                        e.preventDefault();
                        if (state.selectedPoll) {
                          handleUpdatePoll(state.selectedPoll.id, {
                            title: pollForm.title,
                            description: pollForm.description,
                            options: pollForm.options.filter(
                              (opt) => opt.text.trim() !== ""
                            ),
                            isActive: pollForm.isActive,
                          });
                        }
                      }
                    : handleCreatePoll
                }
                className="space-y-6"
              >
                <div>
                  <label
                    htmlFor="poll-title"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Poll Title *
                  </label>
                  <input
                    type="text"
                    id="poll-title"
                    value={pollForm.title}
                    onChange={(e) =>
                      setPollForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="What's your favorite pizza topping?"
                    required
                    disabled={state.isLoading}
                  />
                </div>

                <div>
                  <label
                    htmlFor="poll-description"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Description (Optional)
                  </label>
                  <textarea
                    id="poll-description"
                    value={pollForm.description}
                    onChange={(e) =>
                      setPollForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                    placeholder="Add more details about your poll..."
                    disabled={state.isLoading}
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="block text-sm font-medium text-gray-700">
                      Poll Options *
                    </label>
                    <button
                      type="button"
                      onClick={addPollOption}
                      className="text-sm text-blue-600 hover:text-blue-800"
                      disabled={
                        state.isLoading || pollForm.options.length >= 10
                      }
                    >
                      + Add Option
                    </button>
                  </div>

                  <div className="space-y-3">
                    {pollForm.options.map((option, index) => (
                      <div key={index} className="flex items-center space-x-3">
                        <select
                          value={option.icon}
                          onChange={(e) =>
                            updatePollOption(index, "icon", e.target.value)
                          }
                          className="w-16 px-2 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          disabled={state.isLoading}
                        >
                          {availableIcons.map((icon) => (
                            <option key={icon} value={icon}>
                              {icon}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={option.text}
                          onChange={(e) =>
                            updatePollOption(index, "text", e.target.value)
                          }
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder={`Option ${index + 1}`}
                          required
                          disabled={state.isLoading}
                        />

                        {pollForm.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removePollOption(index)}
                            className="text-red-600 hover:text-red-800 p-2"
                            disabled={state.isLoading}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="poll-active"
                    checked={pollForm.isActive}
                    onChange={(e) =>
                      setPollForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    disabled={state.isLoading}
                  />
                  <label
                    htmlFor="poll-active"
                    className="ml-2 block text-sm text-gray-700"
                  >
                    Activate poll immediately
                  </label>
                </div>

                <div className="flex space-x-4">
                  <button
                    type="submit"
                    disabled={
                      state.isLoading ||
                      !pollForm.title.trim() ||
                      pollForm.options.some((opt) => !opt.text.trim())
                    }
                    className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {state.isLoading
                      ? state.currentView === "create"
                        ? "Creating..."
                        : "Updating..."
                      : state.currentView === "create"
                      ? "Create Poll"
                      : "Update Poll"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        currentView: "dashboard",
                      }))
                    }
                    className="px-6 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
                    disabled={state.isLoading}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;

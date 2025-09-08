// API service for pizza voting functionality
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3001/api";

export interface VoteSubmissionRequest {
  optionId: "yes" | "no";
}

export interface VoteSubmissionResponse {
  success: boolean;
  data: {
    vote: {
      id: string;
      pollId: string;
      sessionId: string;
      optionId: string;
      votedAt: string;
    };
    poll: {
      id: string;
      title: string;
      description?: string;
      options: Array<{
        id: string;
        text: string;
        icon: string;
        votes: number;
        percentage: number;
      }>;
      totalVotes: number;
      isActive: boolean;
    };
    totalVotes: number;
    activeParticipants: number;
    session: {
      id: string;
      pollId: string;
      connectedAt: string;
      lastSeen: string;
    };
    conflictResolution?: {
      previousVote?: {
        optionId: string;
        votedAt: string;
      };
      newVote: {
        optionId: string;
        votedAt: string;
      };
      conflictType: string;
      resolved: boolean;
    };
  };
  message: string;
}

export interface ApiError {
  success: false;
  error: {
    message: string;
    code?: string;
    statusCode: number;
    retryAfter?: number; // For rate limiting
    details?: any;
  };
}

class ApiService {
  private sessionId: string | null = null;
  private retryDelays = [1000, 2000, 4000]; // Exponential backoff delays in ms
  private sessionCreatedAt: Date | null = null;
  private sessionExpiryTime: number = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

  constructor() {
    this.initializeSession();
  }

  private initializeSession(): void {
    // Get existing session data
    const storedSessionId = localStorage.getItem("pizza-poll-session-id");
    const storedCreatedAt = localStorage.getItem(
      "pizza-poll-session-created-at"
    );

    // Check if existing session is still valid
    if (storedSessionId && storedCreatedAt) {
      const createdAt = new Date(storedCreatedAt);
      const now = new Date();
      const sessionAge = now.getTime() - createdAt.getTime();

      if (sessionAge < this.sessionExpiryTime) {
        // Session is still valid
        this.sessionId = storedSessionId;
        this.sessionCreatedAt = createdAt;
        console.log("🔑 Using existing session:", this.sessionId);
        return;
      } else {
        // Session expired, clean up
        console.log("⏰ Session expired, creating new one");
        this.clearSession();
      }
    }

    // Create new session
    this.createNewSession();
  }

  private createNewSession(): void {
    this.sessionId = this.generateSessionId();
    this.sessionCreatedAt = new Date();

    localStorage.setItem("pizza-poll-session-id", this.sessionId);
    localStorage.setItem(
      "pizza-poll-session-created-at",
      this.sessionCreatedAt.toISOString()
    );

    console.log("🆕 Created new session:", this.sessionId);
  }

  private clearSession(): void {
    localStorage.removeItem("pizza-poll-session-id");
    localStorage.removeItem("pizza-poll-session-created-at");
    this.sessionId = null;
    this.sessionCreatedAt = null;
  }

  private generateSessionId(): string {
    // Generate a more robust session ID with timestamp and random components
    const timestamp = Date.now().toString(36);
    const randomPart1 = Math.random().toString(36).substr(2, 9);
    const randomPart2 = Math.random().toString(36).substr(2, 9);
    return `session_${timestamp}_${randomPart1}_${randomPart2}`;
  }

  public getSessionId(): string | null {
    return this.sessionId;
  }

  public getSessionAge(): number | null {
    if (!this.sessionCreatedAt) return null;
    return Date.now() - this.sessionCreatedAt.getTime();
  }

  public isSessionValid(): boolean {
    if (!this.sessionId || !this.sessionCreatedAt) return false;
    const age = this.getSessionAge();
    return age !== null && age < this.sessionExpiryTime;
  }

  public refreshSession(): void {
    if (!this.isSessionValid()) {
      this.clearSession();
      this.createNewSession();
    }
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async makeRequestWithRetry<T>(
    endpoint: string,
    options: RequestInit = {},
    maxRetries: number = 3
  ): Promise<T> {
    let lastError: ApiError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.makeRequest<T>(endpoint, options);
      } catch (error) {
        lastError = error as ApiError;

        // Don't retry for client errors (4xx) except 429 (rate limiting)
        if (
          lastError.error.statusCode >= 400 &&
          lastError.error.statusCode < 500 &&
          lastError.error.statusCode !== 429
        ) {
          throw lastError;
        }

        // Don't retry on the last attempt
        if (attempt === maxRetries) {
          throw lastError;
        }

        // Calculate delay with exponential backoff
        const baseDelay =
          this.retryDelays[Math.min(attempt, this.retryDelays.length - 1)];
        const jitter = Math.random() * 1000; // Add jitter to prevent thundering herd
        const delay = baseDelay + jitter;

        console.log(
          `API request failed (attempt ${attempt + 1}/${
            maxRetries + 1
          }), retrying in ${Math.round(delay)}ms...`,
          lastError.error.message
        );

        await this.sleep(delay);
      }
    }

    throw lastError!;
  }

  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;

    // Ensure we have a valid session before making requests
    this.refreshSession();

    const headers = {
      "Content-Type": "application/json",
      ...(this.sessionId && { "x-session-id": this.sessionId }),
      ...options.headers,
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      // Handle session management from response headers
      const newSessionId = response.headers.get("x-session-id");
      const sessionConflict = response.headers.get("x-session-conflict");

      if (newSessionId && newSessionId !== this.sessionId) {
        console.log("🔄 Session ID updated by server:", newSessionId);
        this.sessionId = newSessionId;
        this.sessionCreatedAt = new Date();
        localStorage.setItem("pizza-poll-session-id", newSessionId);
        localStorage.setItem(
          "pizza-poll-session-created-at",
          this.sessionCreatedAt.toISOString()
        );
      }

      // Handle session conflicts
      if (sessionConflict === "resolved") {
        console.log("⚠️ Session conflict detected and resolved by server");
      }

      const data = await response.json();

      if (!response.ok) {
        // Extract rate limiting information
        const retryAfter = response.headers.get("retry-after");
        const retryAfterSeconds = retryAfter
          ? parseInt(retryAfter, 10)
          : undefined;

        // Create enhanced error message based on status code
        let enhancedMessage = data.message || "An error occurred";

        if (response.status === 429) {
          enhancedMessage = retryAfterSeconds
            ? `Too many requests. Please wait ${retryAfterSeconds} seconds before trying again.`
            : "Too many requests. Please wait a moment before trying again.";
        } else if (response.status === 503) {
          enhancedMessage =
            "Service temporarily unavailable. Please try again in a moment.";
        } else if (response.status === 500) {
          enhancedMessage = "Server error occurred. Please try again.";
        } else if (response.status === 404) {
          enhancedMessage = "The requested resource was not found.";
        } else if (response.status >= 400 && response.status < 500) {
          enhancedMessage =
            data.message ||
            "Invalid request. Please check your input and try again.";
        }

        throw {
          success: false,
          error: {
            message: enhancedMessage,
            code: data.code,
            statusCode: response.status,
            retryAfter: retryAfterSeconds,
            details: data.details,
          },
        } as ApiError;
      }

      return data;
    } catch (error) {
      if (error && typeof error === "object" && "success" in error) {
        throw error; // Re-throw API errors
      }

      // Handle different types of network errors
      let networkMessage =
        "Network error. Please check your connection and try again.";

      if (error instanceof TypeError && error.message.includes("fetch")) {
        networkMessage =
          "Unable to connect to the server. Please check your internet connection.";
      } else if (error instanceof Error) {
        if (error.name === "AbortError") {
          networkMessage = "Request timed out. Please try again.";
        } else if (error.message.includes("timeout")) {
          networkMessage =
            "Request timed out. The server may be busy, please try again.";
        }
      }

      throw {
        success: false,
        error: {
          message: networkMessage,
          statusCode: 0,
        },
      } as ApiError;
    }
  }

  /**
   * Submit a vote for the pizza poll with enhanced session management
   */
  async submitVote(optionId: "yes" | "no"): Promise<VoteSubmissionResponse> {
    const pollId = "pizza-poll-2024"; // Fixed poll ID as per design

    // Ensure we have a valid session before voting
    this.refreshSession();

    // Use retry mechanism for vote submission with session conflict handling
    return this.makeRequestWithRetry<VoteSubmissionResponse>(
      `/polls/${pollId}/vote`,
      {
        method: "POST",
        body: JSON.stringify({ optionId }),
      },
      2
    ); // Limit retries for vote submission to avoid duplicate votes
  }

  /**
   * Get current poll data with vote counts
   */
  async getPollData(): Promise<{
    success: boolean;
    data: VoteSubmissionResponse["data"]["poll"] & {
      activeParticipants: number;
    };
  }> {
    const pollId = "pizza-poll-2024";

    // Use retry mechanism for data fetching
    return this.makeRequestWithRetry(`/polls/${pollId}/vote-counts`, {}, 3);
  }

  /**
   * Get user's current vote
   */
  async getMyVote(): Promise<{
    success: boolean;
    data: {
      hasVoted: boolean;
      vote: {
        id: string;
        pollId: string;
        sessionId: string;
        optionId: string;
        votedAt: string;
      } | null;
    };
  }> {
    const pollId = "pizza-poll-2024";

    // Use retry mechanism for user vote fetching
    return this.makeRequestWithRetry(`/polls/${pollId}/my-vote`, {}, 3);
  }

  /**
   * Get session information
   */
  async getSessionInfo(): Promise<{
    success: boolean;
    data: {
      session: {
        id: string;
        pollId: string;
        connectedAt: string;
        lastSeen: string;
        duration: number;
      };
      poll: {
        id: string;
        title: string;
        isActive: boolean;
      } | null;
      vote: {
        optionId: string;
        votedAt: string;
      } | null;
    };
  }> {
    if (!this.sessionId) {
      throw {
        success: false,
        error: {
          message: "No active session",
          statusCode: 400,
        },
      } as ApiError;
    }

    try {
      return await this.makeRequestWithRetry(
        `/sessions/${this.sessionId}`,
        {},
        2
      );
    } catch (error) {
      const apiError = error as ApiError;
      // If session doesn't exist (404), that's expected for new sessions
      if (apiError.error?.statusCode === 404) {
        // Don't log this as an error since it's expected behavior
        throw apiError;
      }
      // Re-throw other errors normally
      throw error;
    }
  }

  /**
   * Validate current session with server
   */
  async validateSession(): Promise<{
    success: boolean;
    data: {
      isValid: boolean;
      sessionId: string;
      expiresAt?: string;
    };
  }> {
    if (!this.sessionId) {
      return {
        success: true,
        data: {
          isValid: false,
          sessionId: "",
        },
      };
    }

    try {
      const sessionInfo = await this.getSessionInfo();
      return {
        success: true,
        data: {
          isValid: true,
          sessionId: this.sessionId,
          expiresAt: sessionInfo.data.session.lastSeen,
        },
      };
    } catch (error) {
      // Check if it's a 404 (session not found) - this is normal for new sessions
      const apiError = error as ApiError;
      if (apiError.error?.statusCode === 404) {
        // Session doesn't exist on backend yet, but that's okay
        // The session will be created when the user votes or connects via WebSocket
        // Don't log this as it's expected behavior for new sessions
        return {
          success: true,
          data: {
            isValid: true, // Consider it valid since it will be created when needed
            sessionId: this.sessionId,
          },
        };
      }

      // For other errors, create a new session
      console.warn(
        "Session validation failed, creating new session:",
        apiError.error?.message
      );
      this.clearSession();
      this.createNewSession();

      return {
        success: true,
        data: {
          isValid: false,
          sessionId: this.sessionId!,
        },
      };
    }
  }
}

export const apiService = new ApiService();

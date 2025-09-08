/**
 * Pizza Poll API Service
 *
 * Dedicated API service for pizza poll operations with enhanced error handling,
 * retry logic, and TypeScript interfaces for all request/response types.
 */

// Base API configuration
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3001/api";
const PIZZA_POLL_ID = "pizza-poll-2024";

// TypeScript interfaces for API request/response types
export interface PizzaPollOption {
  id: "yes" | "no";
  text: string;
  icon: string;
  votes: number;
  percentage: number;
}

export interface PizzaPollData {
  id: string;
  title: string;
  description?: string;
  options: PizzaPollOption[];
  totalVotes: number;
  isActive: boolean;
  activeParticipants: number;
  createdAt: string;
  updatedAt: string;
}

export interface PizzaVoteRequest {
  optionId: "yes" | "no";
}

export interface PizzaVoteResponse {
  success: boolean;
  data: {
    vote: {
      id: string;
      pollId: string;
      sessionId: string;
      optionId: "yes" | "no";
      votedAt: string;
    };
    poll: PizzaPollData;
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
        optionId: "yes" | "no";
        votedAt: string;
      };
      newVote: {
        optionId: "yes" | "no";
        votedAt: string;
      };
      conflictType: string;
      resolved: boolean;
    };
  };
  message: string;
}

export interface PizzaPollDataResponse {
  success: boolean;
  data: PizzaPollData;
}

export interface UserVoteResponse {
  success: boolean;
  data: {
    hasVoted: boolean;
    vote: {
      id: string;
      pollId: string;
      sessionId: string;
      optionId: "yes" | "no";
      votedAt: string;
    } | null;
  };
}

export interface SessionInfoResponse {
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
      optionId: "yes" | "no";
      votedAt: string;
    } | null;
  };
}

export interface PizzaApiError {
  success: false;
  error: {
    message: string;
    code?: string;
    statusCode: number;
    retryAfter?: number;
    details?: any;
  };
}

// Retry configuration
interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitterMax: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
  jitterMax: 1000,
};

const VOTE_RETRY_CONFIG: RetryConfig = {
  maxRetries: 2, // Limit retries for votes to avoid duplicates
  baseDelay: 500,
  maxDelay: 2000,
  backoffMultiplier: 2,
  jitterMax: 500,
};

class PizzaApiService {
  private sessionId: string | null = null;
  private sessionCreatedAt: Date | null = null;
  private readonly sessionExpiryTime = 24 * 60 * 60 * 1000; // 24 hours

  constructor() {
    this.initializeSession();
  }

  /**
   * Initialize or restore session from localStorage
   */
  private initializeSession(): void {
    const storedSessionId = localStorage.getItem("pizza-poll-session-id");
    const storedCreatedAt = localStorage.getItem(
      "pizza-poll-session-created-at"
    );

    if (storedSessionId && storedCreatedAt) {
      const createdAt = new Date(storedCreatedAt);
      const sessionAge = Date.now() - createdAt.getTime();

      if (sessionAge < this.sessionExpiryTime) {
        this.sessionId = storedSessionId;
        this.sessionCreatedAt = createdAt;
        return;
      }
    }

    this.createNewSession();
  }

  /**
   * Create a new session ID and store it
   */
  private createNewSession(): void {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substr(2, 12);
    this.sessionId = `pizza_session_${timestamp}_${randomPart}`;
    this.sessionCreatedAt = new Date();

    localStorage.setItem("pizza-poll-session-id", this.sessionId);
    localStorage.setItem(
      "pizza-poll-session-created-at",
      this.sessionCreatedAt.toISOString()
    );
  }

  /**
   * Get current session ID
   */
  public getSessionId(): string | null {
    return this.sessionId;
  }

  /**
   * Check if current session is valid
   */
  public isSessionValid(): boolean {
    if (!this.sessionId || !this.sessionCreatedAt) return false;
    const age = Date.now() - this.sessionCreatedAt.getTime();
    return age < this.sessionExpiryTime;
  }

  /**
   * Refresh session if needed
   */
  private refreshSession(): void {
    if (!this.isSessionValid()) {
      this.createNewSession();
    }
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Calculate retry delay with exponential backoff and jitter
   */
  private calculateRetryDelay(attempt: number, config: RetryConfig): number {
    const exponentialDelay = Math.min(
      config.baseDelay * Math.pow(config.backoffMultiplier, attempt),
      config.maxDelay
    );
    const jitter = Math.random() * config.jitterMax;
    return exponentialDelay + jitter;
  }

  /**
   * Determine if error is retryable
   */
  private isRetryableError(error: PizzaApiError): boolean {
    const { statusCode } = error.error;

    // Don't retry client errors (4xx) except rate limiting (429)
    if (statusCode >= 400 && statusCode < 500 && statusCode !== 429) {
      return false;
    }

    // Retry server errors (5xx) and rate limiting (429)
    return statusCode >= 500 || statusCode === 429 || statusCode === 0;
  }

  /**
   * Make HTTP request with enhanced error handling
   */
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    this.refreshSession();

    const url = `${API_BASE_URL}${endpoint}`;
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

      // Handle session updates from server
      const newSessionId = response.headers.get("x-session-id");
      if (newSessionId && newSessionId !== this.sessionId) {
        this.sessionId = newSessionId;
        this.sessionCreatedAt = new Date();
        localStorage.setItem("pizza-poll-session-id", newSessionId);
        localStorage.setItem(
          "pizza-poll-session-created-at",
          this.sessionCreatedAt.toISOString()
        );
      }

      const data = await response.json();

      if (!response.ok) {
        const retryAfter = response.headers.get("retry-after");
        const retryAfterSeconds = retryAfter
          ? parseInt(retryAfter, 10)
          : undefined;

        let enhancedMessage = data.message || "An error occurred";

        // Enhance error messages based on status code
        switch (response.status) {
          case 429:
            enhancedMessage = retryAfterSeconds
              ? `Too many requests. Please wait ${retryAfterSeconds} seconds before trying again.`
              : "Too many requests. Please wait before trying again.";
            break;
          case 503:
            enhancedMessage =
              "Pizza poll service temporarily unavailable. Please try again.";
            break;
          case 500:
            enhancedMessage =
              "Server error occurred while processing your vote. Please try again.";
            break;
          case 404:
            enhancedMessage = "Pizza poll not found. Please refresh the page.";
            break;
          case 400:
            enhancedMessage =
              data.message || "Invalid vote option. Please try again.";
            break;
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
        } as PizzaApiError;
      }

      return data;
    } catch (error) {
      if (error && typeof error === "object" && "success" in error) {
        throw error; // Re-throw API errors
      }

      // Handle network errors
      let networkMessage =
        "Network error. Please check your connection and try again.";

      if (error instanceof TypeError && error.message.includes("fetch")) {
        networkMessage =
          "Unable to connect to pizza poll server. Please check your internet connection.";
      } else if (error instanceof Error) {
        if (error.name === "AbortError") {
          networkMessage = "Request timed out. Please try again.";
        } else if (error.message.includes("timeout")) {
          networkMessage = "Request timed out. The server may be busy.";
        }
      }

      throw {
        success: false,
        error: {
          message: networkMessage,
          statusCode: 0,
        },
      } as PizzaApiError;
    }
  }

  /**
   * Make request with retry logic
   */
  private async makeRequestWithRetry<T>(
    endpoint: string,
    options: RequestInit = {},
    retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG
  ): Promise<T> {
    let lastError: PizzaApiError;

    for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
      try {
        return await this.makeRequest<T>(endpoint, options);
      } catch (error) {
        lastError = error as PizzaApiError;

        // Don't retry if error is not retryable
        if (!this.isRetryableError(lastError)) {
          throw lastError;
        }

        // Don't retry on the last attempt
        if (attempt === retryConfig.maxRetries) {
          throw lastError;
        }

        const delay = this.calculateRetryDelay(attempt, retryConfig);
        console.log(
          `Pizza API request failed (attempt ${attempt + 1}/${
            retryConfig.maxRetries + 1
          }), retrying in ${Math.round(delay)}ms...`,
          lastError.error.message
        );

        await this.sleep(delay);
      }
    }

    throw lastError!;
  }

  /**
   * Fetch pizza poll data with vote counts and statistics
   */
  async getPollData(): Promise<PizzaPollDataResponse> {
    return this.makeRequestWithRetry<PizzaPollDataResponse>(
      `/api/polls/${PIZZA_POLL_ID}/vote-counts`,
      {},
      DEFAULT_RETRY_CONFIG
    );
  }

  /**
   * Submit a vote for the pizza poll
   */
  async submitVote(optionId: "yes" | "no"): Promise<PizzaVoteResponse> {
    return this.makeRequestWithRetry<PizzaVoteResponse>(
      `/api/polls/${PIZZA_POLL_ID}/vote`,
      {
        method: "POST",
        body: JSON.stringify({ optionId }),
      },
      VOTE_RETRY_CONFIG // Use limited retries for votes
    );
  }

  /**
   * Get current user's vote for the pizza poll
   */
  async getMyVote(): Promise<UserVoteResponse> {
    return this.makeRequestWithRetry<UserVoteResponse>(
      `/api/polls/${PIZZA_POLL_ID}/my-vote`,
      {},
      DEFAULT_RETRY_CONFIG
    );
  }

  /**
   * Get current session information
   */
  async getSessionInfo(): Promise<SessionInfoResponse> {
    if (!this.sessionId) {
      throw {
        success: false,
        error: {
          message: "No active session",
          statusCode: 400,
        },
      } as PizzaApiError;
    }

    return this.makeRequestWithRetry<SessionInfoResponse>(
      `/api/sessions/${this.sessionId}`,
      {},
      { ...DEFAULT_RETRY_CONFIG, maxRetries: 2 } // Limit retries for session info
    );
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
      // If session is invalid, create a new one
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

  /**
   * Get poll results with detailed statistics
   */
  async getPollResults(): Promise<{
    success: boolean;
    data: {
      pollId: string;
      title: string;
      totalVotes: number;
      activeParticipants: number;
      options: PizzaPollOption[];
      lastUpdated: string;
    };
  }> {
    return this.makeRequestWithRetry(
      `/api/polls/${PIZZA_POLL_ID}/results`,
      {},
      DEFAULT_RETRY_CONFIG
    );
  }

  /**
   * Clear current session (useful for testing or logout)
   */
  public clearSession(): void {
    localStorage.removeItem("pizza-poll-session-id");
    localStorage.removeItem("pizza-poll-session-created-at");
    this.sessionId = null;
    this.sessionCreatedAt = null;
  }

  /**
   * Get session statistics
   */
  public getSessionStats(): {
    sessionId: string | null;
    isValid: boolean;
    age: number | null;
    expiresIn: number | null;
  } {
    const age = this.sessionCreatedAt
      ? Date.now() - this.sessionCreatedAt.getTime()
      : null;
    const expiresIn = age ? this.sessionExpiryTime - age : null;

    return {
      sessionId: this.sessionId,
      isValid: this.isSessionValid(),
      age,
      expiresIn: expiresIn && expiresIn > 0 ? expiresIn : null,
    };
  }
}

// Export singleton instance
export const pizzaApiService = new PizzaApiService();

// Types are already exported as interfaces above

import { Poll } from "../stores/types";

export interface ApiResponse<T> {
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface PollApiResponse extends ApiResponse<Poll> {}

export interface HealthCheckResponse
  extends ApiResponse<{
    status: string;
    timestamp: string;
    uptime: number;
  }> {}

export interface MetricsResponse
  extends ApiResponse<{
    activeConnections: number;
    totalVotes: number;
    activePollsCount: number;
    responseTime: number;
  }> {}

class ApiService {
  private baseUrl: string;
  private defaultHeaders: HeadersInit;

  constructor(baseUrl: string = "http://localhost:3001") {
    this.baseUrl = baseUrl;
    this.defaultHeaders = {
      "Content-Type": "application/json",
    };
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${this.baseUrl}${endpoint}`;
      const config: RequestInit = {
        ...options,
        headers: {
          ...this.defaultHeaders,
          ...options.headers,
        },
      };

      const response = await fetch(url, config);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          error: {
            code: `HTTP_${response.status}`,
            message:
              errorData.message ||
              `HTTP ${response.status}: ${response.statusText}`,
            details: errorData,
          },
        };
      }

      const data = await response.json();
      return { data };
    } catch (error) {
      return {
        error: {
          code: "NETWORK_ERROR",
          message:
            error instanceof Error ? error.message : "Network request failed",
          details: error,
        },
      };
    }
  }

  // Poll Management
  async getPoll(pollId: string): Promise<PollApiResponse> {
    return this.request<Poll>(`/api/polls/${pollId}`);
  }

  async createPoll(pollData: {
    title: string;
    description?: string;
    options: Array<{ text: string; icon: string }>;
  }): Promise<PollApiResponse> {
    return this.request<Poll>("/api/polls", {
      method: "POST",
      body: JSON.stringify(pollData),
    });
  }

  async updatePoll(
    pollId: string,
    updates: Partial<{
      title: string;
      description: string;
      isActive: boolean;
    }>
  ): Promise<PollApiResponse> {
    return this.request<Poll>(`/api/polls/${pollId}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    });
  }

  async deletePoll(pollId: string): Promise<ApiResponse<{ success: boolean }>> {
    return this.request<{ success: boolean }>(`/api/polls/${pollId}`, {
      method: "DELETE",
    });
  }

  // Voting
  async submitVote(
    pollId: string,
    optionId: string
  ): Promise<
    ApiResponse<{
      success: boolean;
      voteId: string;
      newCount: number;
    }>
  > {
    return this.request<{
      success: boolean;
      voteId: string;
      newCount: number;
    }>(`/api/polls/${pollId}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionId }),
    });
  }

  async getPollResults(pollId: string): Promise<
    ApiResponse<{
      pollId: string;
      totalVotes: number;
      results: Array<{
        optionId: string;
        votes: number;
        percentage: number;
      }>;
    }>
  > {
    return this.request<{
      pollId: string;
      totalVotes: number;
      results: Array<{
        optionId: string;
        votes: number;
        percentage: number;
      }>;
    }>(`/api/polls/${pollId}/results`);
  }

  // Health and Monitoring
  async healthCheck(): Promise<HealthCheckResponse> {
    return this.request<{
      status: string;
      timestamp: string;
      uptime: number;
    }>("/api/health");
  }

  async getMetrics(): Promise<MetricsResponse> {
    return this.request<{
      activeConnections: number;
      totalVotes: number;
      activePollsCount: number;
      responseTime: number;
    }>("/api/metrics");
  }

  // Utility methods
  setBaseUrl(url: string): void {
    this.baseUrl = url;
  }

  setDefaultHeaders(headers: HeadersInit): void {
    this.defaultHeaders = { ...this.defaultHeaders, ...headers };
  }

  // Session management (if needed for authentication)
  setAuthToken(token: string): void {
    this.defaultHeaders = {
      ...this.defaultHeaders,
      Authorization: `Bearer ${token}`,
    };
  }

  clearAuthToken(): void {
    const { Authorization, ...headers } = this.defaultHeaders as any;
    this.defaultHeaders = headers;
  }
}

// Export singleton instance
export const apiService = new ApiService();

// Export class for testing or custom instances
export { ApiService };

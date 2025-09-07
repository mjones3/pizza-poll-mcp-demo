export interface Vote {
  id: string;
  pollId: string;
  sessionId: string;
  optionId: string;
  votedAt: Date;
}

export interface VoteRequest {
  pollId: string;
  optionId: string;
}

export interface VoteResponse {
  id: string;
  pollId: string;
  sessionId: string;
  optionId: string;
  votedAt: string;
}

export interface VoteData {
  pollId: string;
  optionId: string;
  sessionId: string;
  totalVotes: number;
  optionVotes: number;
}

// WebSocket vote event types
export interface CastVoteEvent {
  pollId: string;
  optionId: string;
}

export interface VoteBroadcastData {
  pollId: string;
  optionId: string;
  sessionId: string;
  totalVotes: number;
  options: PollOption[];
  timestamp: string;
}

export interface PollOption {
  id: string;
  text: string;
  icon: string;
  votes: number;
  percentage: number;
}

export interface VoteConflictResolution {
  previousVote?: {
    optionId: string;
    votedAt: string;
  };
  newVote: {
    optionId: string;
    votedAt: string;
  };
  resolved: boolean;
}

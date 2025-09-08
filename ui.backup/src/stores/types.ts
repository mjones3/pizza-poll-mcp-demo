// Types for the state management stores

export interface PollOption {
  id: string;
  text: string;
  icon: string;
  votes: number;
  percentage: number;
}

export interface Poll {
  id: string;
  title: string;
  description?: string;
  options: PollOption[];
  totalVotes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Vote {
  id: string;
  pollId: string;
  sessionId: string;
  optionId: string;
  votedAt: Date;
}

export interface ConnectionStatus {
  isConnected: boolean;
  participantCount: number;
  lastSync: Date;
  isReconnecting: boolean;
  isOffline: boolean; // Browser offline status
  offlineSince?: Date; // When we went offline
}

export interface QueuedVote {
  id: string;
  pollId: string;
  optionId: string;
  timestamp: Date;
  retryCount: number;
}

export interface VotingState {
  currentVote?: string; // optionId of current vote
  isVoting: boolean;
  lastVoteTime?: Date;
  optimisticVotes: Record<string, number>; // optionId -> vote count
  pendingVotes: string[]; // queue of votes to send when reconnected
  queuedVotes: QueuedVote[]; // Enhanced queue with metadata
  offlineVotes: Record<string, QueuedVote>; // Votes made while offline
  conflictedVotes: QueuedVote[]; // Votes that had conflicts during sync
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: Date;
}

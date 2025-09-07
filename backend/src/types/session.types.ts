export interface Session {
  id: string;
  pollId: string;
  connectedAt: Date;
  lastSeen: Date;
}

export interface SessionResponse {
  id: string;
  pollId: string;
  connectedAt: string;
  lastSeen: string;
}

export interface ConnectionStatus {
  isConnected: boolean;
  participantCount: number;
  lastSync: Date;
}

export interface ConnectionStatusResponse {
  isConnected: boolean;
  participantCount: number;
  lastSync: string;
}

// WebSocket event types
export interface JoinPollEvent {
  pollId: string;
}

export interface LeavePollEvent {
  pollId: string;
}

export interface PollUpdateEvent {
  pollId: string;
  title: string;
  description?: string;
  options: any[];
  totalVotes: number;
  isActive: boolean;
  updatedAt: string;
}

export interface ParticipantCountUpdate {
  pollId: string;
  participantCount: number;
  timestamp: string;
}

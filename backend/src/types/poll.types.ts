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

export interface CreatePollRequest {
  title: string;
  description?: string;
  options: Omit<PollOption, "votes" | "percentage">[];
}

export interface UpdatePollRequest {
  title?: string;
  description?: string;
  options?: Omit<PollOption, "votes" | "percentage">[];
  isActive?: boolean;
}

export interface PollResponse {
  id: string;
  title: string;
  description?: string;
  options: PollOption[];
  totalVotes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

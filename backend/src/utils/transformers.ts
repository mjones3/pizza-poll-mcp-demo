import {
  Poll as PrismaPoll,
  Vote as PrismaVote,
  Session as PrismaSession,
} from "@prisma/client";
import {
  Poll,
  PollOption,
  PollResponse,
  Vote,
  VoteResponse,
  Session,
  SessionResponse,
} from "../types";

// Poll transformers
export const transformPollFromDatabase = (
  prismaPoll: PrismaPoll & { votes?: PrismaVote[] },
  votes?: PrismaVote[]
): Poll => {
  const pollVotes = votes || prismaPoll.votes || [];
  const options = Array.isArray(prismaPoll.options) ? prismaPoll.options : [];

  // Calculate vote counts for each option
  const voteCounts = pollVotes.reduce((acc, vote) => {
    acc[vote.optionId] = (acc[vote.optionId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalVotes = pollVotes.length;

  // Transform options with vote counts and percentages
  const transformedOptions: PollOption[] = options.map((option: any) => {
    const voteCount = voteCounts[option.id] || 0;
    const percentage =
      totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;

    return {
      id: option.id,
      text: option.text,
      icon: option.icon,
      votes: voteCount,
      percentage,
    };
  });

  return {
    id: prismaPoll.id,
    title: prismaPoll.title,
    description: prismaPoll.description || undefined,
    options: transformedOptions,
    totalVotes,
    isActive: prismaPoll.isActive,
    createdAt: prismaPoll.createdAt,
    updatedAt: prismaPoll.updatedAt,
  };
};

export const transformPollToResponse = (
  poll: PrismaPoll | Poll,
  voteCounts: Record<string, number> = {},
  totalVotes: number = 0
): PollResponse => {
  const options = Array.isArray(poll.options) ? poll.options : [];

  // Transform options with vote counts and percentages
  const transformedOptions: PollOption[] = options.map((option: any) => {
    const voteCount = voteCounts[option.id] || 0;
    const percentage =
      totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;

    return {
      id: option.id,
      text: option.text,
      icon: option.icon,
      votes: voteCount,
      percentage,
    };
  });

  return {
    id: poll.id,
    title: poll.title,
    description: poll.description || undefined,
    options: transformedOptions,
    totalVotes,
    isActive: poll.isActive,
    createdAt: poll.createdAt.toISOString(),
    updatedAt: poll.updatedAt.toISOString(),
  };
};

export const transformPollOptionsForDatabase = (
  options: Omit<PollOption, "votes" | "percentage">[]
): any => {
  return options.map((option) => ({
    id: option.id,
    text: option.text,
    icon: option.icon,
  }));
};

// Vote transformers
export const transformVoteFromDatabase = (prismaVote: PrismaVote): Vote => {
  return {
    id: prismaVote.id,
    pollId: prismaVote.pollId,
    sessionId: prismaVote.sessionId,
    optionId: prismaVote.optionId,
    votedAt: prismaVote.votedAt,
  };
};

export const transformVoteToResponse = (vote: Vote): VoteResponse => {
  return {
    id: vote.id,
    pollId: vote.pollId,
    sessionId: vote.sessionId,
    optionId: vote.optionId,
    votedAt: vote.votedAt.toISOString(),
  };
};

// Session transformers
export const transformSessionFromDatabase = (
  prismaSession: PrismaSession
): Session => {
  return {
    id: prismaSession.id,
    pollId: prismaSession.pollId,
    connectedAt: prismaSession.connectedAt,
    lastSeen: prismaSession.lastSeen,
  };
};

export const transformSessionToResponse = (
  session: Session
): SessionResponse => {
  return {
    id: session.id,
    pollId: session.pollId,
    connectedAt: session.connectedAt.toISOString(),
    lastSeen: session.lastSeen.toISOString(),
  };
};

// Utility functions for data aggregation
export const calculateVoteStatistics = (
  votes: Vote[],
  options: PollOption[]
) => {
  const voteCounts = votes.reduce((acc, vote) => {
    acc[vote.optionId] = (acc[vote.optionId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalVotes = votes.length;

  return options.map((option) => ({
    ...option,
    votes: voteCounts[option.id] || 0,
    percentage:
      totalVotes > 0
        ? Math.round(((voteCounts[option.id] || 0) / totalVotes) * 100)
        : 0,
  }));
};

export const aggregateVotesByOption = (
  votes: Vote[]
): Record<string, number> => {
  return votes.reduce((acc, vote) => {
    acc[vote.optionId] = (acc[vote.optionId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
};

// Data sanitization utilities
export const sanitizeStringInput = (input: string): string => {
  return input.trim().replace(/\s+/g, " ");
};

export const sanitizePollData = (data: any) => {
  return {
    ...data,
    title: data.title ? sanitizeStringInput(data.title) : data.title,
    description: data.description
      ? sanitizeStringInput(data.description)
      : data.description,
    options: data.options
      ? data.options.map((option: any) => ({
          ...option,
          text: option.text ? sanitizeStringInput(option.text) : option.text,
        }))
      : data.options,
  };
};

// WebSocket event transformers
export const transformVoteDataForBroadcast = (
  vote: Vote,
  poll: Poll,
  updatedOptions: PollOption[]
) => {
  return {
    pollId: vote.pollId,
    optionId: vote.optionId,
    sessionId: vote.sessionId,
    totalVotes: poll.totalVotes,
    options: updatedOptions,
    timestamp: vote.votedAt.toISOString(),
  };
};

export const transformConnectionStatusForBroadcast = (
  participantCount: number,
  isConnected: boolean = true
) => {
  return {
    isConnected,
    participantCount,
    lastSync: new Date().toISOString(),
  };
};

export const transformPollUpdateForBroadcast = (poll: Poll) => {
  return {
    pollId: poll.id,
    title: poll.title,
    description: poll.description,
    options: poll.options,
    totalVotes: poll.totalVotes,
    isActive: poll.isActive,
    updatedAt: poll.updatedAt.toISOString(),
  };
};

// Database query result transformers
export const transformVoteCountsToOptions = (
  options: any[],
  voteCounts: Record<string, number>,
  totalVotes: number
): PollOption[] => {
  return options.map((option) => {
    const voteCount = voteCounts[option.id] || 0;
    const percentage =
      totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;

    return {
      id: option.id,
      text: option.text,
      icon: option.icon,
      votes: voteCount,
      percentage,
    };
  });
};

export const transformSessionsToParticipantCount = (
  sessions: Session[]
): number => {
  // Filter out sessions that haven't been seen in the last 5 minutes
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  const activeSessions = sessions.filter(
    (session) => session.lastSeen > fiveMinutesAgo
  );
  return activeSessions.length;
};

// Error response transformers
export const transformErrorForResponse = (
  error: Error,
  code: string = "INTERNAL_ERROR"
) => {
  return {
    error: {
      code,
      message: error.message,
      timestamp: new Date(),
    },
  };
};

export const transformValidationErrorForResponse = (errors: string[]) => {
  return {
    error: {
      code: "VALIDATION_ERROR",
      message: "Validation failed",
      details: errors,
      timestamp: new Date(),
    },
  };
};

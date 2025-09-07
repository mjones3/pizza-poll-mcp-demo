# State Management for Pizza Polling App

This directory contains the Zustand-based state management system for the Pizza Polling App, providing real-time data synchronization with WebSocket events and optimistic updates.

## Architecture

The state management system consists of three main stores:

1. **PollStore** - Manages poll data and vote counts
2. **VotingStore** - Handles voting state and optimistic updates
3. **ConnectionStore** - Tracks WebSocket connection status

## Stores

### PollStore (`pollStore.ts`)

Manages poll data including options, vote counts, and percentages.

```typescript
import { usePollStore } from "./stores/pollStore";

const {
  currentPoll,
  isLoading,
  error,
  setPoll,
  updateVoteCount,
  incrementVoteCount,
} = usePollStore();
```

**Key Features:**

- Automatic percentage calculation
- Real-time vote count updates
- Error handling
- Loading states

### VotingStore (`votingStore.ts`)

Handles voting state with optimistic updates and offline support.

```typescript
import { useVotingStore } from "./stores/votingStore";

const {
  currentVote,
  isVoting,
  optimisticVotes,
  pendingVotes,
  addOptimisticVote,
  rollbackOptimisticVote,
} = useVotingStore();
```

**Key Features:**

- Optimistic vote updates
- Vote rollback on errors
- Offline vote queuing
- Persistent state (localStorage)

### ConnectionStore (`connectionStore.ts`)

Manages WebSocket connection status and participant tracking.

```typescript
import { useConnectionStore } from "./stores/connectionStore";

const {
  isConnected,
  participantCount,
  isReconnecting,
  reconnectAttempts,
  setConnected,
  getConnectionStatusText,
} = useConnectionStore();
```

**Key Features:**

- Connection status tracking
- Automatic reconnection with exponential backoff
- Participant count management
- Connection status text generation

## WebSocket Service

The `websocketService.ts` provides WebSocket communication with automatic state synchronization.

```typescript
import { websocketService } from "./services/websocketService";

// Connect to WebSocket
await websocketService.connect();

// Join a poll
websocketService.joinPoll("poll-id");

// Cast a vote (with optimistic updates)
websocketService.castVote("poll-id", "option-id");
```

**Key Features:**

- Automatic reconnection
- Message queuing for offline scenarios
- Optimistic updates with rollback
- Heartbeat monitoring

## Custom Hook

The `usePollData` hook provides a convenient interface combining all stores:

```typescript
import { usePollData } from "./hooks/usePollData";

const {
  poll,
  isLoading,
  error,
  currentVote,
  isVoting,
  isConnected,
  participantCount,
  vote,
  getVoteCountWithOptimistic,
  getPercentageWithOptimistic,
} = usePollData("poll-id");
```

## Usage Example

```typescript
import React from "react";
import { usePollData } from "./hooks/usePollData";

const PollComponent: React.FC<{ pollId: string }> = ({ pollId }) => {
  const {
    poll,
    isConnected,
    vote,
    getVoteCountWithOptimistic,
    getPercentageWithOptimistic,
  } = usePollData(pollId);

  if (!poll) return <div>Loading...</div>;

  return (
    <div>
      <h2>{poll.title}</h2>
      <div className={isConnected ? "connected" : "disconnected"}>
        Status: {isConnected ? "Connected" : "Disconnected"}
      </div>

      {poll.options.map((option) => {
        const voteCount = getVoteCountWithOptimistic(option.id);
        const percentage = getPercentageWithOptimistic(option.id);

        return (
          <div key={option.id}>
            <button onClick={() => vote(option.id)}>
              {option.text} ({voteCount} votes - {percentage.toFixed(1)}%)
            </button>
          </div>
        );
      })}
    </div>
  );
};
```

## Optimistic Updates

The system implements optimistic updates for better user experience:

1. **Vote Submission**: Immediately updates UI before server confirmation
2. **Rollback**: Reverts changes if server rejects the vote
3. **Conflict Resolution**: Handles simultaneous votes from multiple users
4. **Offline Support**: Queues votes when disconnected

## Testing

Run tests with:

```bash
npm run test:run
```

Tests cover:

- Store state management
- Optimistic updates
- Vote counting and percentages
- Error handling
- Connection state management

## Requirements Satisfied

This implementation satisfies the following requirements:

- **3.1**: Real-time vote count updates across all clients
- **3.2**: Updates display within 1 second and handle concurrent updates
- **12.3**: Optimistic updates with rollback capability for offline scenarios

## Integration

The state management system integrates with:

- WebSocket server for real-time communication
- Local storage for persistence
- React components via hooks
- Error boundaries for graceful degradation

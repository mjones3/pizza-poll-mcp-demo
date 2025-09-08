# Custom Hooks for Pizza Voting App

This directory contains custom React hooks that provide poll data management, vote submission logic, and WebSocket connection management for the pizza voting application.

## Hooks Overview

### 1. `usePizzaPoll` - Poll Data Management

**Location**: `ui/src/hooks/usePizzaPoll.ts`

**Purpose**: Manages poll data fetching, caching, and state management for the pizza poll.

**Key Features**:

- Auto-loading of poll data and user votes on mount
- Manual refresh capabilities
- Utility methods for accessing poll data (vote percentages, option data, etc.)
- Error handling and loading states
- Callback support for external updates (e.g., from WebSocket)

**Usage**:

```typescript
const {
  pollData,
  userVote,
  isLoading,
  error,
  hasVoted,
  loadPollData,
  refresh,
  getOptionData,
  getTotalVotes,
  getVotePercentage,
} = usePizzaPoll({
  pollId: "pizza-poll-2024",
  autoLoad: true,
  onPollUpdate: (poll) => console.log("Poll updated:", poll),
});
```

### 2. `useVoting` - Vote Submission Logic

**Location**: `ui/src/hooks/useVoting.ts`

**Purpose**: Handles vote submission with enhanced error handling, session management, and conflict resolution.

**Key Features**:

- Vote submission with retry logic
- Session validation before voting
- Rate limiting handling
- Conflict resolution support
- Concurrent vote prevention
- Comprehensive error handling

**Usage**:

```typescript
const {
  isSubmitting,
  submittingOption,
  error,
  rateLimitInfo,
  submitVote,
  canVote,
  isVotingDisabled,
} = useVoting({
  pollId: "pizza-poll-2024",
  onVoteSuccess: (result) => console.log("Vote successful:", result),
  onConflictResolution: (conflict) =>
    console.log("Conflict resolved:", conflict),
});
```

### 3. `usePizzaWebSocket` - Enhanced WebSocket Management

**Location**: `ui/src/hooks/usePizzaWebSocket.ts`

**Purpose**: Provides enhanced WebSocket connection management specifically tailored for the pizza poll with better error handling and state management.

**Key Features**:

- Auto-connection and auto-join poll capabilities
- Enhanced connection state tracking
- Automatic reconnection with exponential backoff
- Real-time poll and vote updates
- Participant count tracking
- Comprehensive error handling and recovery

**Usage**:

```typescript
const {
  connectionState,
  isConnected,
  participantCount,
  error,
  connect,
  joinPoll,
  requestSync,
  getConnectionInfo,
} = usePizzaWebSocket({
  pollId: "pizza-poll-2024",
  autoConnect: true,
  onPollUpdate: (data) => console.log("Poll update:", data),
  onVoteUpdate: (data) => console.log("Vote update:", data),
});
```

## Integration with Existing Components

These hooks are designed to work seamlessly with the existing `PizzaVotingPage` component and can replace the current inline logic for better separation of concerns and reusability.

### Migration Path

1. **Replace direct API calls** with `usePizzaPoll` hook
2. **Replace vote submission logic** with `useVoting` hook
3. **Enhance WebSocket handling** with `usePizzaWebSocket` hook
4. **Maintain existing UI behavior** while improving error handling and state management

## Error Handling

All hooks provide comprehensive error handling:

- **Network errors**: Automatic retry with exponential backoff
- **Rate limiting**: User-friendly feedback and automatic recovery
- **Session conflicts**: Automatic resolution and user notification
- **WebSocket disconnections**: Automatic reconnection and data sync

## Testing

Each hook includes comprehensive unit tests:

- `usePizzaPoll.test.ts` - Tests poll data management
- `useVoting.test.ts` - Tests vote submission logic
- `usePizzaWebSocket.test.ts` - Tests WebSocket connection management
- `hooks-integration.test.ts` - Tests hooks working together

## Requirements Fulfilled

This implementation fulfills the following requirements from the specification:

- **4.1**: Real-time vote updates via WebSocket
- **4.2**: Progress bar updates without page refresh
- **4.3**: Total vote count updates in real-time
- **5.1**: Integration with existing poll API endpoints

## Benefits

1. **Separation of Concerns**: Business logic separated from UI components
2. **Reusability**: Hooks can be used across multiple components
3. **Testability**: Each hook can be tested independently
4. **Error Handling**: Centralized and consistent error handling
5. **Performance**: Optimized state management and API calls
6. **Maintainability**: Clear interfaces and well-documented code

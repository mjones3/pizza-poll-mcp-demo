# WebSocket Integration

This document describes the WebSocket integration for real-time polling functionality.

## Overview

The WebSocket integration provides real-time communication between the client and server for:

- Live vote updates
- Participant tracking
- Connection status monitoring
- Offline support with vote queuing

## Architecture

### WebSocket Service (`websocketService.ts`)

The main service class that handles Socket.io client connections:

- **Connection Management**: Automatic reconnection with exponential backoff
- **Event Handling**: Structured event system for poll updates and voting
- **Offline Detection**: Browser online/offline event handling
- **Message Queuing**: Queues messages when offline for later transmission

### Custom Hooks

#### `useWebSocket(autoConnect?: boolean)`

Basic WebSocket connection management.

```typescript
const { isConnected, connect, disconnect, service } = useWebSocket(true);
```

#### `usePollSubscription(pollId: string | null)`

Manages poll subscription and real-time updates.

```typescript
const { poll, loading, error, joinPoll, leavePoll, requestSync } =
  usePollSubscription("poll-123");
```

#### `useVoting(pollId: string)`

Handles voting functionality with optimistic updates.

```typescript
const { currentVote, isVoting, castVote, changeVote, canVote } =
  useVoting("poll-123");
```

#### `useConnectionStatus()`

Provides detailed connection status and utilities.

```typescript
const { statusMessage, connectionQuality, participantCount, manualReconnect } =
  useConnectionStatus();
```

## Event System

### Client to Server Events

- `join-poll`: Join a specific poll room
- `leave-poll`: Leave a poll room
- `cast-vote`: Submit a vote
- `request-sync`: Request data synchronization

### Server to Client Events

- `poll-update`: Receive updated poll data
- `vote-cast`: Notification of a new vote
- `participant-count`: Updated participant count
- `connection-status`: Connection status update
- `error`: Error notifications
- `sync-complete`: Data synchronization complete

## Features

### Automatic Reconnection

The service automatically attempts to reconnect with:

- Exponential backoff (1s, 2s, 4s, 8s, 16s, 30s max)
- Maximum 5 reconnection attempts
- Automatic poll re-joining on reconnection

### Optimistic Updates

Votes are applied immediately to the UI and rolled back if they fail:

- Immediate visual feedback
- Automatic rollback on errors
- Conflict resolution with server data

### Offline Support

- Detects browser online/offline status
- Queues votes when offline
- Automatic sync when connection is restored
- User notifications for offline state

### Connection Quality Monitoring

- **Good**: Connected with recent sync
- **Poor**: Connected but unstable (recent reconnects or old sync)
- **Offline**: Not connected or browser offline

## Usage Examples

### Basic Connection

```typescript
import { useWebSocket } from "../hooks";

function MyComponent() {
  const { isConnected, connect, disconnect } = useWebSocket(true);

  return (
    <div>
      Status: {isConnected ? "Connected" : "Disconnected"}
      {!isConnected && <button onClick={connect}>Connect</button>}
    </div>
  );
}
```

### Poll Subscription

```typescript
import { usePollSubscription } from "../hooks";

function PollComponent({ pollId }: { pollId: string }) {
  const { poll, loading, error, requestSync } = usePollSubscription(pollId);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!poll) return <div>No poll data</div>;

  return (
    <div>
      <h2>{poll.title}</h2>
      <button onClick={requestSync}>Refresh</button>
      {/* Poll options */}
    </div>
  );
}
```

### Voting

```typescript
import { useVoting } from "../hooks";

function VotingComponent({ pollId }: { pollId: string }) {
  const { currentVote, isVoting, castVote, canVote } = useVoting(pollId);

  const handleVote = (optionId: string) => {
    if (canVote()) {
      castVote(optionId);
    }
  };

  return (
    <div>
      {/* Voting options */}
      <button
        onClick={() => handleVote("option-1")}
        disabled={!canVote() || isVoting}
      >
        Vote for Option 1
      </button>
    </div>
  );
}
```

### Connection Status

```typescript
import { useConnectionStatus } from "../hooks";

function ConnectionIndicator() {
  const {
    statusMessage,
    connectionQuality,
    manualReconnect,
    canPerformRealtimeActions,
  } = useConnectionStatus();

  const getStatusColor = () => {
    switch (connectionQuality) {
      case "good":
        return "green";
      case "poor":
        return "yellow";
      case "offline":
        return "red";
    }
  };

  return (
    <div style={{ color: getStatusColor() }}>
      {statusMessage}
      {!canPerformRealtimeActions && (
        <button onClick={manualReconnect}>Reconnect</button>
      )}
    </div>
  );
}
```

## Error Handling

The system handles various error scenarios:

- **Connection Errors**: Automatic reconnection attempts
- **Vote Errors**: Optimistic update rollback
- **Network Errors**: Offline detection and queuing
- **Server Errors**: User-friendly error messages

## Testing

The hooks are fully tested with:

- Unit tests for individual hooks
- Integration tests for hook interactions
- Mock services for isolated testing
- Error scenario testing

Run tests with:

```bash
npm test
```

## Configuration

WebSocket service configuration:

```typescript
const service = new WebSocketService("http://localhost:3001");
```

Default configuration:

- Auto-connect: enabled
- Reconnection attempts: 5
- Reconnection delay: 1s to 30s (exponential backoff)
- Timeout: 20s
- Heartbeat: 30s intervals

## Browser Compatibility

Requires:

- WebSocket support (all modern browsers)
- Socket.io client library
- ES6+ features (async/await, destructuring)

## Performance Considerations

- Connection pooling: Single connection per client
- Event throttling: Prevents UI flooding
- Memory management: Automatic cleanup on unmount
- Efficient re-renders: React.memo and selective updates

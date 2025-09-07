# PollContainer Component

The `PollContainer` is the main orchestration component for managing poll state and WebSocket connections in the Pizza Polling Application. It handles poll data fetching, real-time synchronization, error handling, and session management.

## Features

- **Poll Data Fetching**: Fetches initial poll data from REST API
- **Real-time Synchronization**: Manages WebSocket connections for live updates
- **Error Handling**: Comprehensive error handling with retry mechanisms
- **Session Management**: Handles poll session initialization and cleanup
- **Connection Status**: Displays real-time connection status and participant count
- **Offline Support**: Graceful handling of connection failures

## Requirements Addressed

- **1.1**: Display available pizza options with current vote counts
- **1.3**: Fetch latest vote counts from server
- **3.4**: Handle connection loss and attempt reconnection
- **10.4**: Graceful degradation of functionality on errors

## Usage

### Basic Usage

```tsx
import { PollContainer } from "./components/PollContainer";

function App() {
  return (
    <PollContainer
      pollId="your-poll-id"
      onPollLoad={(pollId) => console.log("Poll loaded:", pollId)}
      onError={(error) => console.error("Poll error:", error)}
    />
  );
}
```

### With Custom Content

```tsx
import { PollContainer } from "./components/PollContainer";
import { CustomVotingInterface } from "./components/CustomVotingInterface";

function CustomPollPage() {
  return (
    <PollContainer pollId="your-poll-id">
      <CustomVotingInterface />
    </PollContainer>
  );
}
```

### With Custom Error Fallback

```tsx
import { PollContainer } from "./components/PollContainer";

const CustomErrorFallback = ({ error, retry }) => (
  <div className="custom-error">
    <h2>Oops! Something went wrong</h2>
    <p>{error?.message}</p>
    <button onClick={retry}>Try Again</button>
  </div>
);

function App() {
  return (
    <PollContainer
      pollId="your-poll-id"
      fallbackComponent={CustomErrorFallback}
    />
  );
}
```

## Props

| Prop                | Type                                                      | Required | Description                                         |
| ------------------- | --------------------------------------------------------- | -------- | --------------------------------------------------- |
| `pollId`            | `string`                                                  | Yes      | The ID of the poll to load and manage               |
| `onError`           | `(error: Error) => void`                                  | No       | Callback fired when an error occurs                 |
| `onPollLoad`        | `(pollId: string) => void`                                | No       | Callback fired when poll loads successfully         |
| `onPollLeave`       | `(pollId: string) => void`                                | No       | Callback fired when leaving the poll                |
| `className`         | `string`                                                  | No       | Additional CSS classes for the container            |
| `children`          | `React.ReactNode`                                         | No       | Custom content to render instead of default poll UI |
| `fallbackComponent` | `React.ComponentType<{error?: Error, retry: () => void}>` | No       | Custom error fallback component                     |

## State Management

The component integrates with several Zustand stores:

- **PollStore**: Manages poll data and vote counts
- **ConnectionStore**: Tracks WebSocket connection status
- **VotingStore**: Handles voting state and optimistic updates

## Error Handling

The component implements comprehensive error handling:

1. **API Errors**: Handles REST API failures with retry mechanisms
2. **Connection Errors**: Manages WebSocket connection failures
3. **Timeout Errors**: Handles initialization timeouts
4. **Recovery**: Automatic retry with exponential backoff

### Error States

- **Loading**: Shows loading spinner during initialization
- **Connection Issues**: Displays connection status with retry options
- **API Failures**: Shows error message with retry button
- **Timeout**: Handles initialization timeout with recovery options

## Connection Management

The component manages WebSocket connections through several phases:

1. **Initialization**: Fetches initial data from REST API
2. **Connection**: Establishes WebSocket connection
3. **Subscription**: Joins poll room for real-time updates
4. **Synchronization**: Keeps data in sync with server
5. **Cleanup**: Properly cleans up on unmount

## Performance Considerations

- **Lazy Loading**: Only fetches data when needed
- **Connection Pooling**: Reuses WebSocket connections
- **Optimistic Updates**: Provides immediate feedback
- **Error Recovery**: Automatic retry with backoff
- **Memory Management**: Proper cleanup of timers and subscriptions

## Testing

The component includes comprehensive tests covering:

- Initialization and data fetching
- Connection status management
- Error handling and recovery
- Cleanup and memory management
- Custom content rendering
- Callback functionality

Run tests with:

```bash
npm test PollContainer
```

## Dependencies

- React 18+
- Zustand (state management)
- Socket.io-client (WebSocket)
- Custom hooks and services

## Architecture

```
PollContainer
├── API Service (REST)
├── WebSocket Service (Real-time)
├── State Stores (Zustand)
├── Error Boundary
└── UI Components
    ├── Card (Voting)
    ├── ProgressBarType (Results)
    └── TextContentTitle (Header)
```

## Best Practices

1. **Always provide a pollId**: The component requires a valid poll ID
2. **Handle errors gracefully**: Implement onError callback for custom error handling
3. **Use custom fallbacks**: Provide custom error components for better UX
4. **Monitor connection status**: The component provides real-time connection feedback
5. **Clean up properly**: The component handles cleanup automatically

## Troubleshooting

### Common Issues

1. **Poll not loading**: Check if the poll ID exists and API is accessible
2. **Connection issues**: Verify WebSocket server is running
3. **Slow initialization**: Check network connectivity and server response times
4. **Memory leaks**: Ensure proper cleanup by not preventing unmount

### Debug Mode

Enable debug logging by setting:

```javascript
localStorage.setItem("debug", "poll-container:*");
```

This will log detailed information about the component's lifecycle and state changes.

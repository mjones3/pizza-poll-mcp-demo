# ConnectionStatus Component

A React component that displays real-time connection status with visual indicators for connected, disconnected, and reconnecting states. It includes participant count display with live updates and manual reconnection functionality.

## Features

- **Real-time Connection Status**: Visual indicators for connected, disconnected, and reconnecting states
- **Participant Count**: Live updates showing the number of active participants
- **Manual Reconnection**: User-controlled reconnection functionality
- **Connection Quality**: Visual feedback for connection quality (good, poor, offline)
- **Compact Mode**: Space-efficient display option
- **Accessibility**: Full ARIA support and keyboard navigation
- **Customizable**: Flexible display options and custom callbacks

## Requirements

This component fulfills the following requirements:

- **4.2**: Visual indicators for voting activity and connection status
- **9.2**: Real-time participant count updates when users join or leave
- **9.3**: Connection status display for users
- **12.1**: Offline indicator and network interruption handling

## Usage

### Basic Usage

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";

function App() {
  return (
    <div>
      <ConnectionStatus />
    </div>
  );
}
```

### With Custom Configuration

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";

function App() {
  return (
    <ConnectionStatus
      showParticipantCount={true}
      showReconnectButton={true}
      showLastSync={true}
      compact={false}
      className="my-custom-class"
    />
  );
}
```

### Compact Mode

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";

function Header() {
  return (
    <div className="header">
      <ConnectionStatus compact={true} showReconnectButton={false} />
    </div>
  );
}
```

### With Custom Callbacks

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";

function App() {
  const handleReconnect = async () => {
    console.log("Custom reconnect logic");
    // Your custom reconnection logic here
  };

  const handleDisconnect = () => {
    console.log("Custom disconnect logic");
    // Your custom disconnection logic here
  };

  return (
    <ConnectionStatus
      onReconnect={handleReconnect}
      onDisconnect={handleDisconnect}
    />
  );
}
```

## Props

| Prop                   | Type                          | Default     | Description                                  |
| ---------------------- | ----------------------------- | ----------- | -------------------------------------------- |
| `className`            | `string`                      | `""`        | Additional CSS classes to apply              |
| `showParticipantCount` | `boolean`                     | `true`      | Whether to show the participant count        |
| `showReconnectButton`  | `boolean`                     | `true`      | Whether to show reconnect/disconnect buttons |
| `showLastSync`         | `boolean`                     | `false`     | Whether to show the last sync time           |
| `compact`              | `boolean`                     | `false`     | Whether to use compact display mode          |
| `onReconnect`          | `() => void \| Promise<void>` | `undefined` | Custom reconnect callback                    |
| `onDisconnect`         | `() => void`                  | `undefined` | Custom disconnect callback                   |

## Connection States

The component displays different visual states based on the connection status:

### Connected (Good Quality)

- **Indicator**: Green dot
- **Background**: Green tint
- **Message**: "Connected and ready for real-time updates"
- **Actions**: Disconnect button available

### Connected (Poor Quality)

- **Indicator**: Yellow dot
- **Background**: Yellow tint
- **Message**: "Connection is unstable. Some features may be delayed"
- **Actions**: Disconnect button available

### Disconnected

- **Indicator**: Red dot
- **Background**: Red tint
- **Message**: "Disconnected from server. Votes will be queued until reconnected"
- **Actions**: Reconnect button available

### Reconnecting

- **Indicator**: Pulsing yellow dot
- **Background**: Yellow tint
- **Message**: "Reconnecting... (attempt X/Y) - next attempt in Xs"
- **Actions**: Spinner animation, no buttons

### Offline

- **Indicator**: Red dot
- **Background**: Red tint
- **Message**: "You are offline. Check your internet connection"
- **Actions**: Disabled reconnect button

### Max Reconnect Attempts Reached

- **Indicator**: Red dot
- **Background**: Red tint
- **Message**: "Connection failed after multiple attempts. Please refresh the page"
- **Actions**: No reconnect button

## Accessibility

The component includes comprehensive accessibility features:

- **ARIA Labels**: Proper labeling for screen readers
- **Role Attributes**: Semantic HTML structure
- **Keyboard Navigation**: Full keyboard support for interactive elements
- **Status Announcements**: Connection state changes are announced to screen readers
- **High Contrast**: Visual indicators work with high contrast modes

## Dependencies

The component relies on the following hooks and services:

- `useConnectionStatus`: Provides connection state and actions
- WebSocket service integration through the connection store
- Zustand stores for state management

## Testing

The component includes comprehensive tests covering:

- All connection states (connected, disconnected, reconnecting, offline)
- User interactions (reconnect, disconnect buttons)
- Custom callback functionality
- Accessibility features
- Configuration options
- Edge cases (max reconnect attempts, poor connection quality)

Run tests with:

```bash
npm test ConnectionStatus
```

## Styling

The component uses Tailwind CSS classes and follows the application's design system. Key styling features:

- Responsive design that works on all screen sizes
- Smooth transitions between states
- Consistent color scheme with semantic meaning
- Proper spacing and typography hierarchy

## Integration Examples

### In a Poll Container

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";
import { PollContainer } from "../components/PollContainer";

function PollPage() {
  return (
    <div>
      <ConnectionStatus className="mb-4" />
      <PollContainer pollId="example-poll" />
    </div>
  );
}
```

### In a Header

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";

function AppHeader() {
  return (
    <header className="flex justify-between items-center p-4">
      <h1>Pizza Polling App</h1>
      <ConnectionStatus
        compact={true}
        showReconnectButton={false}
        showLastSync={false}
      />
    </header>
  );
}
```

### With Error Boundary

```tsx
import { ConnectionStatus } from "../components/ConnectionStatus";
import { ErrorBoundary } from "../components/ErrorBoundary";

function App() {
  return (
    <ErrorBoundary>
      <ConnectionStatus />
    </ErrorBoundary>
  );
}
```

## Performance Considerations

- The component re-renders only when connection state changes
- Uses React.memo and useCallback for optimization
- Minimal DOM updates through efficient state management
- Debounced updates prevent excessive re-renders during connection fluctuations

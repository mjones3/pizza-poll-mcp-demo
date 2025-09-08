# ParticipantCounter Component

A React component that displays active participant count with real-time updates and engagement metrics for pizza polling sessions.

## Features

- **Real-time participant count**: Shows the number of active users connected to the poll
- **Live updates**: Automatically updates when users join or leave the poll
- **Engagement metrics**: Displays participation rate, total votes, and average votes per user
- **Activity indicators**: Visual indicators showing voting activity levels (inactive, low, moderate, high)
- **Responsive design**: Supports both compact and full display modes
- **Connection awareness**: Shows offline status and handles disconnected states

## Requirements Fulfilled

- **4.4**: Visual indicators of voting activity
- **9.1**: Shows number of active participants
- **9.2**: Real-time updates when users join or leave
- **9.4**: Displays engagement metrics

## Props

```typescript
interface ParticipantCounterProps {
  className?: string; // Additional CSS classes
  showTotalVotes?: boolean; // Show total vote count (default: true)
  showEngagementMetrics?: boolean; // Show participation metrics (default: true)
  showActivityIndicator?: boolean; // Show activity level indicator (default: true)
  compact?: boolean; // Use compact display mode (default: false)
  pollId?: string; // Specific poll ID (optional)
}
```

## Usage

### Basic Usage

```tsx
import { ParticipantCounter } from "./components/ParticipantCounter";

function PollPage() {
  return (
    <div>
      <ParticipantCounter />
    </div>
  );
}
```

### Compact Mode

```tsx
<ParticipantCounter compact={true} className="mb-4" />
```

### Customized Display

```tsx
<ParticipantCounter
  showTotalVotes={true}
  showEngagementMetrics={true}
  showActivityIndicator={true}
  className="bg-gray-50 shadow-sm"
/>
```

### Minimal Display

```tsx
<ParticipantCounter
  showTotalVotes={false}
  showEngagementMetrics={false}
  compact={true}
/>
```

## Display Modes

### Full Mode (Default)

- Shows participant count and total votes in a card layout
- Displays engagement metrics including participation rate
- Shows activity level indicator with visual feedback
- Includes progress bar for participation rate
- Shows connection status when offline

### Compact Mode

- Inline display with participant count, vote count, and activity dot
- Suitable for headers or sidebars
- Minimal space usage while maintaining key information

## Activity Levels

The component automatically calculates and displays activity levels:

- **High Activity** 🔥: 80%+ participation rate (green indicators)
- **Active** 📊: 50-79% participation rate (blue indicators)
- **Some Activity** 📈: 20-49% participation rate (yellow indicators)
- **Quiet** 💤: <20% participation rate (gray indicators)

## Real-time Updates

The component automatically updates when:

- Users join or leave the poll session
- Votes are cast by any participant
- Connection status changes
- Poll data is synchronized

## Accessibility

- Proper ARIA labels for screen readers
- Semantic HTML structure
- Color-blind friendly indicators
- Keyboard navigation support

## Styling

The component uses Tailwind CSS classes and supports:

- Responsive design
- Dark/light mode compatibility
- Custom styling via className prop
- Consistent design system integration

## Dependencies

- React 18+
- Zustand stores (connectionStore, pollStore, votingStore)
- Tailwind CSS for styling

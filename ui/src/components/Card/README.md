# Enhanced Card Component

The Card component has been enhanced to support real-time voting functionality while maintaining full backward compatibility with existing usage.

## Features

### Real-time Voting Support

- **WebSocket Integration**: Handles vote submission via WebSocket connections
- **Loading States**: Visual feedback during vote processing with loading spinners
- **Vote State Persistence**: Maintains voting state across sessions
- **Conflict Resolution**: Handles optimistic updates and rollback scenarios
- **Offline Support**: Queues votes when offline and syncs when reconnected

### Accessibility Features

- **Keyboard Navigation**: Full keyboard support with Enter and Space key handling
- **ARIA Labels**: Comprehensive screen reader support
- **Focus Management**: Proper focus states and tabindex handling
- **Visual Indicators**: Clear visual feedback for different voting states

### Visual Feedback

- **State-based Styling**: Different visual states for voting, voted, pending, and offline
- **Optimistic Updates**: Immediate visual feedback with rollback capability
- **Connection Status**: Visual indicators for online/offline status
- **Loading Animations**: Smooth transitions and loading spinners

## Usage

### Voting Mode

```tsx
import { Card } from './components/Card';
import { PollOption } from './stores/types';

const option: PollOption = {
  id: 'pizza-1',
  text: 'Pepperoni Pizza',
  icon: '🍕',
  votes: 15,
  percentage: 45.5,
};

// Basic voting card
<Card
  pollId="poll-123"
  option={option}
  isVotingMode={true}
/>

// With custom vote handler
<Card
  pollId="poll-123"
  option={option}
  isVotingMode={true}
  onVote={(optionId) => console.log('Voted for:', optionId)}
/>

// Disabled voting
<Card
  pollId="poll-123"
  option={option}
  isVotingMode={true}
  disabled={true}
/>
```

### Legacy Mode (Backward Compatible)

```tsx
// Original Card usage continues to work unchanged
<Card
  heading="Card Title"
  body="Card description text"
  text="Button Text"
  icon={<MyIcon />}
/>
```

## Props

### Voting Props (New)

| Prop           | Type                         | Default     | Description                                     |
| -------------- | ---------------------------- | ----------- | ----------------------------------------------- |
| `pollId`       | `string`                     | `undefined` | ID of the poll this card belongs to             |
| `option`       | `PollOption`                 | `undefined` | Poll option data including votes and percentage |
| `isVotingMode` | `boolean`                    | `false`     | Enables voting functionality                    |
| `onVote`       | `(optionId: string) => void` | `undefined` | Custom vote handler (optional)                  |
| `disabled`     | `boolean`                    | `false`     | Disables voting interactions                    |

### Legacy Props (Existing)

| Prop        | Type          | Default          | Description            |
| ----------- | ------------- | ---------------- | ---------------------- |
| `asset`     | `boolean`     | `true`           | Show/hide the icon     |
| `button`    | `boolean`     | `true`           | Show/hide the button   |
| `heading`   | `string`      | `"Title"`        | Card title text        |
| `body`      | `string`      | `"Body text..."` | Card description text  |
| `text`      | `string`      | `"Button"`       | Button text            |
| `icon`      | `JSX.Element` | `<Size32 />`     | Icon component         |
| `className` | `string`      | `""`             | Additional CSS classes |

## Voting States

The Card component automatically handles different voting states:

### 1. Default State

- Shows "Vote" button
- Clickable and interactive
- Hover effects enabled

### 2. Voting State

- Shows "Voting..." with loading spinner
- Button disabled during processing
- Blue color scheme

### 3. Voted State

- Shows "Voted" button
- Button disabled (already voted)
- Green color scheme with ring border

### 4. Pending State (Offline)

- Shows "Pending..." with loading spinner
- Yellow color scheme
- Offline indicator message

### 5. Change Vote State

- Shows "Change Vote" button
- Available when user has voted for different option
- Allows switching votes

### 6. Disabled State

- Shows "Vote" button (disabled)
- Gray color scheme
- Cursor not-allowed

## Integration with Stores

The Card component integrates with the following stores:

- **`useVoting`**: Handles voting logic, optimistic updates, and state management
- **`usePollStore`**: Manages poll data and vote counts
- **`useConnectionStore`**: Tracks WebSocket connection status

## Accessibility

The enhanced Card component includes comprehensive accessibility features:

- **Keyboard Navigation**: Tab, Enter, and Space key support
- **Screen Reader Support**: Proper ARIA labels and roles
- **Focus Management**: Clear focus indicators and logical tab order
- **State Announcements**: Screen readers announce voting state changes

## Testing

The component includes comprehensive tests covering:

- Voting functionality
- State transitions
- Accessibility features
- Backward compatibility
- Error handling
- Offline scenarios

Run tests with:

```bash
npm test -- Card.voting.test.tsx
```

## Examples

See `VotingCardExample.tsx` for a complete implementation example showing both voting mode and legacy usage.

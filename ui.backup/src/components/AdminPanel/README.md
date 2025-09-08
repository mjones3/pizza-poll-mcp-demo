# AdminPanel Component

The AdminPanel component provides a comprehensive administrative interface for managing polls in the Pizza Polling Application.

## Features

### Authentication & Authorization (Requirement 5.4)

- Simple admin login with username/password
- Token-based session management
- Automatic logout functionality
- Development credentials for testing

### Poll Management (Requirements 5.1, 5.2)

- **Create New Polls**: Full poll creation interface with title, description, and multiple options
- **Edit Existing Polls**: Modify poll details, options, and settings
- **Delete Polls**: Remove polls with confirmation dialog
- **Poll Status Control**: Activate/deactivate polls in real-time

### Poll Option Management (Requirement 5.3)

- **Dynamic Options**: Add/remove poll options dynamically
- **Icon Selection**: Choose from predefined emoji icons for each option
- **Option Validation**: Ensure all options have text and unique identifiers
- **Minimum/Maximum Limits**: Enforce 2-10 options per poll

### Real-time Updates (Requirement 5.2)

- **Live Poll Monitoring**: View real-time vote counts and statistics
- **Connection Status**: Display WebSocket connection status
- **Automatic Sync**: Real-time updates when polls are modified
- **Error Handling**: Graceful error handling with user feedback

## Usage

```tsx
import { AdminPanel } from "./components/AdminPanel";

function App() {
  const handlePollCreated = (poll: Poll) => {
    console.log("New poll created:", poll);
  };

  const handlePollUpdated = (poll: Poll) => {
    console.log("Poll updated:", poll);
  };

  const handlePollDeleted = (pollId: string) => {
    console.log("Poll deleted:", pollId);
  };

  const handleError = (error: Error) => {
    console.error("Admin panel error:", error);
  };

  return (
    <AdminPanel
      onPollCreated={handlePollCreated}
      onPollUpdated={handlePollUpdated}
      onPollDeleted={handlePollDeleted}
      onError={handleError}
    />
  );
}
```

## Props

| Prop            | Type                       | Description                     |
| --------------- | -------------------------- | ------------------------------- |
| `className`     | `string`                   | Additional CSS classes          |
| `onPollCreated` | `(poll: Poll) => void`     | Callback when a poll is created |
| `onPollUpdated` | `(poll: Poll) => void`     | Callback when a poll is updated |
| `onPollDeleted` | `(pollId: string) => void` | Callback when a poll is deleted |
| `onError`       | `(error: Error) => void`   | Callback for error handling     |

## Views

### Login View

- Username/password authentication
- Development credentials display
- Error handling for invalid credentials

### Dashboard View

- Overview of all polls
- Quick status toggle (active/inactive)
- Poll statistics and metadata
- Navigation to create/edit views

### Create/Edit Poll View

- Poll title and description fields
- Dynamic option management
- Icon selection for each option
- Poll activation toggle
- Form validation and error handling

## Authentication

For development purposes, the component uses simple credentials:

- **Username**: `admin`
- **Password**: `admin123`

In production, this should be replaced with proper authentication endpoints and secure token management.

## API Integration

The component integrates with the following API endpoints:

- `POST /api/polls` - Create new poll
- `PUT /api/polls/:id` - Update existing poll
- `DELETE /api/polls/:id` - Delete poll
- `GET /api/health` - Health check for connectivity

## State Management

The component manages its own internal state for:

- Authentication status and tokens
- Current view navigation
- Form data for poll creation/editing
- Loading states and error handling
- Poll list and selected poll data

## Error Handling

- Network connectivity errors
- API response errors
- Form validation errors
- Authentication failures
- Real-time connection issues

## Styling

The component uses Tailwind CSS classes for styling and follows the existing design patterns from other components in the application.

## Requirements Mapping

- **5.1**: Poll creation and management interface ✅
- **5.2**: Real-time poll updates and option management ✅
- **5.3**: Poll activation/deactivation controls ✅
- **5.4**: Admin authentication and authorization ✅

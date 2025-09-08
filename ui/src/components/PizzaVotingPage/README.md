# Pizza Voting Page - Vote Submission Implementation

## Overview

This document describes the vote submission functionality implemented for the Pizza Voting Page component.

## Features Implemented

### 1. Vote Submission Handlers

- **Yes Vote**: Click handler for the "Yes" card that submits a vote for the "yes" option
- **No Vote**: Click handler for the "No" card that submits a vote for the "no" option
- **Vote Updates**: Users can change their vote by clicking a different option

### 2. API Integration

- **Vote Submission**: Uses `POST /api/polls/pizza-poll-2024/vote` endpoint
- **Poll Data Fetching**: Uses `GET /api/polls/pizza-poll-2024/vote-counts` endpoint
- **User Vote Status**: Uses `GET /api/polls/pizza-poll-2024/my-vote` endpoint
- **Session Management**: Automatic session ID generation and persistence

### 3. Error Handling

- **Network Errors**: Displays user-friendly error messages with retry options
- **API Errors**: Shows specific error messages from the backend
- **Loading States**: Shows "Voting..." text during vote submission
- **Retry Functionality**: Users can retry failed operations

### 4. User Experience

- **Loading States**: Shows loading indicator while fetching initial data
- **Vote Feedback**: Button text changes to "Voted" after successful submission
- **Real-time Updates**: Vote counts and percentages update immediately after voting
- **Disabled State**: Prevents multiple simultaneous vote submissions

## API Service

The `apiService` handles all API communication:

```typescript
// Submit a vote
await apiService.submitVote("yes" | "no");

// Get current poll data
await apiService.getPollData();

// Get user's current vote
await apiService.getMyVote();
```

## Component State

The component manages the following state:

- `pollData`: Current poll data with vote counts and percentages
- `isLoading`: Loading state for initial data fetch
- `error`: Error message to display to user
- `isSubmittingVote`: Which option is currently being voted on (prevents double submission)
- `userVote`: User's current vote selection

## Testing

### Manual Testing

1. **Start the backend server**:

   ```bash
   cd backend
   npm run dev
   ```

2. **Seed the pizza poll**:

   ```bash
   cd backend
   npm run db:seed:pizza
   ```

3. **Start the frontend**:

   ```bash
   cd ui
   npm run dev
   ```

4. **Test vote submission**:
   - Click "Vote" on the Yes card
   - Verify the vote count increases
   - Click "Vote" on the No card
   - Verify the vote changes and counts update

### API Testing

Test the API endpoints directly:

```bash
# Get current poll data
curl -s http://localhost:3001/api/polls/pizza-poll-2024/vote-counts | jq

# Submit a vote
curl -s -X POST http://localhost:3001/api/polls/pizza-poll-2024/vote \
  -H "Content-Type: application/json" \
  -d '{"optionId": "yes"}' | jq

# Test vote change
curl -s -X POST http://localhost:3001/api/polls/pizza-poll-2024/vote \
  -H "Content-Type: application/json" \
  -H "x-session-id: test-session" \
  -d '{"optionId": "no"}' | jq
```

## Requirements Satisfied

- ✅ **2.1**: Vote submission for Yes option implemented
- ✅ **2.2**: Vote submission for No option implemented
- ✅ **2.3**: Vote persistence using existing backend upsert logic
- ✅ **2.4**: Vote updates (changing votes) handled correctly
- ✅ **2.6**: Comprehensive error handling with user feedback

## Error Scenarios Handled

1. **Network Connectivity Issues**: Shows network error message with retry option
2. **Invalid Vote Options**: Backend validates and returns appropriate error
3. **Poll Not Found**: Displays error if poll doesn't exist
4. **Rate Limiting**: Backend handles rate limiting, frontend shows appropriate message
5. **Session Errors**: Automatic session ID generation and management

## Next Steps

The vote submission functionality is complete and ready for integration with real-time WebSocket updates (Task 6-7) and additional features like participant counting (Task 8).

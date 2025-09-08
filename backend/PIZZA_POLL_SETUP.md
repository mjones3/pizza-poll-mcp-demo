# Pizza Poll Setup Documentation

## Overview

This document describes the pizza poll data structure and backend integration setup for the Pizza Voting Application. The pizza poll is a predefined poll with "Yes" and "No" options using thumbs up/down icons.

## Pizza Poll Structure

### Poll Configuration

- **ID**: `pizza-poll-2024` (predefined, consistent across environments)
- **Title**: "Pizza Poll"
- **Description**: "Vote on whether we should have pizza"
- **Status**: Active by default

### Poll Options

1. **Yes Option**

   - ID: `yes`
   - Text: "Yes"
   - Icon: `thumbs-up`

2. **No Option**
   - ID: `no`
   - Text: "No"
   - Icon: `thumbs-down`

## Database Schema

The pizza poll uses the existing database schema:

```sql
-- Poll table stores the pizza poll configuration
INSERT INTO polls (id, title, description, options, isActive) VALUES (
  'pizza-poll-2024',
  'Pizza Poll',
  'Vote on whether we should have pizza',
  '[{"id":"yes","text":"Yes","icon":"thumbs-up"},{"id":"no","text":"No","icon":"thumbs-down"}]',
  true
);
```

## Setup Scripts

### 1. Pizza Poll Seeding Script

**File**: `src/scripts/seed-pizza-poll.ts`

Creates or updates the pizza poll with the predefined structure.

```bash
# Run pizza poll seeding
npm run db:seed:pizza

# Or run directly
npx tsx src/scripts/seed-pizza-poll.ts
```

### 2. Production Seeding Script

**File**: `src/scripts/seed-pizza-poll-prod.ts`

Production-safe script that only creates/updates the pizza poll.

```bash
# Run production pizza poll seeding
npm run db:seed:pizza:prod
```

### 3. Verification Script

**File**: `src/scripts/verify-pizza-poll.ts`

Verifies that the pizza poll is correctly set up.

```bash
# Verify pizza poll setup
npm run db:verify:pizza
```

## API Endpoints

### Get Pizza Poll

```bash
GET /api/polls/pizza-poll-2024
```

**Response Example**:

```json
{
  "success": true,
  "data": {
    "id": "pizza-poll-2024",
    "title": "Pizza Poll",
    "description": "Vote on whether we should have pizza",
    "options": [
      {
        "id": "yes",
        "text": "Yes",
        "icon": "thumbs-up",
        "votes": 1,
        "percentage": 50
      },
      {
        "id": "no",
        "text": "No",
        "icon": "thumbs-down",
        "votes": 1,
        "percentage": 50
      }
    ],
    "totalVotes": 2,
    "isActive": true,
    "createdAt": "2025-09-07T15:22:31.704Z",
    "updatedAt": "2025-09-07T15:22:31.704Z",
    "activeParticipants": 2
  }
}
```

### Submit Vote

```bash
POST /api/polls/pizza-poll-2024/vote
Content-Type: application/json

{
  "optionId": "yes"  // or "no"
}
```

**Response Example**:

```json
{
  "success": true,
  "data": {
    "vote": {
      "id": "cmf9uf9fn0002tcfl3sog2ub3",
      "pollId": "pizza-poll-2024",
      "sessionId": "002b94e4-720a-4e17-a827-ad99374cc1dd",
      "optionId": "yes",
      "votedAt": "2025-09-07T15:24:01.282Z"
    },
    "poll": {
      "id": "pizza-poll-2024",
      "title": "Pizza Poll",
      "description": "Vote on whether we should have pizza",
      "totalVotes": 1,
      "isActive": true
    },
    "totalVotes": 1,
    "activeParticipants": 1
  },
  "message": "Vote submitted successfully"
}
```

## Integration with Existing Backend

The pizza poll integrates seamlessly with the existing backend infrastructure:

### Database Service

- Uses existing `databaseService.createPoll()` method
- Leverages existing vote counting and percentage calculations
- Integrates with existing session management

### Vote Controller

- Uses existing vote submission endpoints
- Supports vote updates (changing from Yes to No or vice versa)
- Includes existing rate limiting and error handling

### WebSocket Service

- Real-time updates work automatically with existing WebSocket infrastructure
- Poll room joining: `join-poll` event with `pollId: "pizza-poll-2024"`
- Vote broadcasting: `vote-cast` events are sent to all connected clients

## Testing

### Manual API Testing

```bash
# Test poll retrieval
curl -s http://localhost:3001/api/polls/pizza-poll-2024 | jq .

# Test voting for Yes
curl -s -X POST http://localhost:3001/api/polls/pizza-poll-2024/vote \
  -H "Content-Type: application/json" \
  -d '{"optionId": "yes"}' | jq .

# Test voting for No
curl -s -X POST http://localhost:3001/api/polls/pizza-poll-2024/vote \
  -H "Content-Type: application/json" \
  -d '{"optionId": "no"}' | jq .
```

### Automated Testing

The pizza poll can be tested using existing test suites:

- Unit tests: Test poll creation and vote submission
- Integration tests: Test API endpoints and WebSocket updates
- End-to-end tests: Test complete voting workflow

## Deployment

### Development Environment

```bash
# Seed pizza poll in development
npm run db:seed:pizza
```

### Production Environment

```bash
# Seed pizza poll in production (safe)
npm run db:seed:pizza:prod
```

### Docker Environment

```bash
# Seed pizza poll in Docker container
docker exec <container-name> npm run db:seed:pizza
```

## Requirements Satisfied

This implementation satisfies the following requirements:

- **5.1**: Uses existing poll API endpoints for vote submission
- **5.2**: Uses existing WebSocket service for real-time updates
- **5.3**: Uses existing database schema and services
- **8.4**: Uses thumbs up/down icons as specified in the Figma template

## Next Steps

With the pizza poll data structure and backend integration complete, the next steps are:

1. Create the frontend pizza voting page component
2. Integrate Figma template components (Card, ProgressBarType, TextContentTitle)
3. Implement WebSocket connection for real-time updates
4. Add vote submission functionality
5. Implement real-time vote count and percentage calculations

The pizza poll is now ready to be used by the frontend application!

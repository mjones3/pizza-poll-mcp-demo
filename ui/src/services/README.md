# Pizza API Service

This directory contains the API service layer for pizza poll operations with enhanced error handling, retry logic, and TypeScript interfaces.

## Files

### `pizzaApiService.ts`

The main API service for pizza poll operations. Features:

- **Session Management**: Automatic session creation, validation, and persistence
- **Retry Logic**: Exponential backoff with jitter for failed requests
- **Error Handling**: Enhanced error messages and proper error classification
- **TypeScript Support**: Full type safety with comprehensive interfaces
- **Rate Limiting**: Proper handling of rate limiting with retry-after headers

### `apiService.ts`

The original general-purpose API service that provides broader functionality for the entire application.

### `websocketService.ts`

WebSocket service for real-time communication with the backend.

## Pizza API Service Usage

```typescript
import { pizzaApiService } from "./services/pizzaApiService";

// Get poll data
const pollData = await pizzaApiService.getPollData();

// Submit a vote
const voteResult = await pizzaApiService.submitVote("yes");

// Get user's current vote
const myVote = await pizzaApiService.getMyVote();

// Get session information
const sessionInfo = await pizzaApiService.getSessionInfo();

// Validate session
const validation = await pizzaApiService.validateSession();

// Get poll results
const results = await pizzaApiService.getPollResults();
```

## Key Features

### Session Management

- Automatic session creation and persistence in localStorage
- Session validation and expiry handling (24-hour expiry)
- Session conflict resolution with server
- Session statistics and monitoring

### Error Handling

- Network error detection and user-friendly messages
- HTTP status code specific error messages
- Rate limiting detection with retry-after support
- Proper error classification (retryable vs non-retryable)

### Retry Logic

- Exponential backoff with jitter to prevent thundering herd
- Configurable retry policies for different operations
- Limited retries for vote submissions to prevent duplicates
- Automatic retry for server errors and rate limiting

### TypeScript Support

- Comprehensive type definitions for all API operations
- Strict typing for pizza poll options ("yes" | "no")
- Full IntelliSense support in IDEs
- Type-safe error handling

## Configuration

The service uses environment variables for configuration:

- `VITE_API_URL`: Backend API URL (defaults to http://localhost:3001/api)

## Testing

Run the unit tests:

```bash
npm test src/services/__tests__/pizzaApiService.test.ts
```

Run integration tests (requires backend):

```bash
RUN_INTEGRATION_TESTS=true npm test src/services/__tests__/pizzaApiService.integration.test.ts
```

## Error Types

The service defines specific error types:

```typescript
interface PizzaApiError {
  success: false;
  error: {
    message: string;
    code?: string;
    statusCode: number;
    retryAfter?: number; // For rate limiting
    details?: any;
  };
}
```

## Session Statistics

Get detailed session information:

```typescript
const stats = pizzaApiService.getSessionStats();
// Returns:
// {
//   sessionId: string | null;
//   isValid: boolean;
//   age: number | null; // milliseconds since creation
//   expiresIn: number | null; // milliseconds until expiry
// }
```

## Best Practices

1. **Error Handling**: Always wrap API calls in try-catch blocks
2. **Session Management**: Let the service handle session lifecycle automatically
3. **Rate Limiting**: Respect rate limiting errors and don't retry immediately
4. **Type Safety**: Use the provided TypeScript interfaces for type safety
5. **Testing**: Mock the service in component tests, use integration tests for API validation

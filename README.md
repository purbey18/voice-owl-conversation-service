# Voice Owl - Conversation Session Service

A NestJS backend service for managing conversation sessions and events in a Voice AI platform.

## Features

- Create or retrieve conversation sessions (idempotent)
- Add immutable events to sessions (idempotent)
- Retrieve sessions with paginated events
- Complete sessions (idempotent)
- Full concurrency handling and data integrity

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- MongoDB (v5.0 or higher)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd Voice-owl-technical-task
```

2. Install dependencies:
```bash
npm install
```

3. Set up MongoDB:
   - Ensure MongoDB is running locally on `mongodb://localhost:27017`
   - Or set the `MONGODB_URI` environment variable

## Configuration

Create a `.env` file (optional) or set environment variables:

```env
MONGODB_URI=mongodb://localhost:27017/voice-owl
PORT=3000
```

Default values:
- `MONGODB_URI`: `mongodb://localhost:27017/voice-owl`
- `PORT`: `3000`

## Running the Application

### Development Mode

```bash
npm run start:dev
```

The application will start on `http://localhost:3000` (or the port specified in `PORT`).

### Production Mode

```bash
npm run build
npm run start:prod
```

## API Endpoints

### 1. Create or Get Session

**POST** `/sessions`

Creates a new session or returns an existing one (idempotent).

**Request Body:**
```json
{
  "sessionId": "session-123",
  "language": "en",
  "startedAt": "2024-01-01T00:00:00.000Z",
  "status": "initiated",
  "endedAt": null,
  "metadata": {}
}
```

**Response:**
```json
{
  "sessionId": "session-123",
  "status": "initiated",
  "language": "en",
  "startedAt": "2024-01-01T00:00:00.000Z",
  "endedAt": null,
  "metadata": {},
  "events": [],
  "totalEvents": 0
}
```

### 2. Add Event to Session

**POST** `/sessions/:sessionId/events`

Adds an immutable event to a session (idempotent).

**Request Body:**
```json
{
  "eventId": "event-456",
  "type": "user_speech",
  "payload": {
    "text": "Hello, how are you?",
    "confidence": 0.95
  },
  "timestamp": "2024-01-01T00:01:00.000Z"
}
```

**Response:**
```json
{
  "sessionId": "session-123",
  "status": "active",
  "language": "en",
  "startedAt": "2024-01-01T00:00:00.000Z",
  "endedAt": null,
  "metadata": {},
  "events": [
    {
      "eventId": "event-456",
      "sessionId": "session-123",
      "type": "user_speech",
      "payload": {
        "text": "Hello, how are you?",
        "confidence": 0.95
      },
      "timestamp": "2024-01-01T00:01:00.000Z"
    }
  ],
  "totalEvents": 1
}
```

**Event Types:**
- `user_speech`
- `bot_speech`
- `system`

### 3. Get Session with Events

**GET** `/sessions/:sessionId?limit=100&offset=0`

Retrieves a session with its events (paginated).

**Query Parameters:**
- `limit` (optional): Number of events to return (default: 100, max: 1000)
- `offset` (optional): Number of events to skip (default: 0)

**Response:**
```json
{
  "sessionId": "session-123",
  "status": "active",
  "language": "en",
  "startedAt": "2024-01-01T00:00:00.000Z",
  "endedAt": null,
  "metadata": {},
  "events": [...],
  "totalEvents": 5
}
```

### 4. Complete Session

**POST** `/sessions/:sessionId/complete`

Marks a session as completed (idempotent).

**Response:**
```json
{
  "sessionId": "session-123",
  "status": "completed",
  "language": "en",
  "startedAt": "2024-01-01T00:00:00.000Z",
  "endedAt": "2024-01-01T00:05:00.000Z",
  "metadata": {},
  "events": [...],
  "totalEvents": 5
}
```

## Example Usage

### Using cURL

1. Create a session:
```bash
curl -X POST http://localhost:3000/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "session-123",
    "language": "en",
    "startedAt": "2024-01-01T00:00:00.000Z"
  }'
```

2. Add an event:
```bash
curl -X POST http://localhost:3000/sessions/session-123/events \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "event-456",
    "type": "user_speech",
    "payload": {"text": "Hello"},
    "timestamp": "2024-01-01T00:01:00.000Z"
  }'
```

3. Get session:
```bash
curl http://localhost:3000/sessions/session-123?limit=10&offset=0
```

4. Complete session:
```bash
curl -X POST http://localhost:3000/sessions/session-123/complete
```

## Project Structure

```
src/
├── controllers/          # HTTP request handlers
│   └── conversation-session.controller.ts
├── services/            # Business logic
│   └── conversation-session.service.ts
├── repositories/        # Database access layer
│   ├── conversation-session.repository.ts
│   └── conversation-event.repository.ts
├── schemas/             # Mongoose schemas
│   ├── conversation-session.schema.ts
│   └── conversation-event.schema.ts
├── dto/                 # Data transfer objects
│   ├── create-session.dto.ts
│   ├── create-event.dto.ts
│   ├── session-response.dto.ts
│   └── pagination-query.dto.ts
├── exceptions/          # Exception filters
│   └── http-exception.filter.ts
├── app.module.ts        # Root module
└── main.ts              # Application entry point
```

## Key Features

### Idempotency
- All POST operations are idempotent
- Duplicate requests return the same result
- Safe to retry on network errors

### Concurrency Handling
- Database-level unique constraints prevent duplicates
- Atomic operations ensure data consistency
- Handles concurrent requests correctly

### Data Integrity
- Unique indexes enforce constraints
- Events are immutable once created
- Proper error handling and validation

## Development

### Code Formatting

```bash
npm run format
```

### Linting

```bash
npm run lint
```

### Building

```bash
npm run build
```

## MongoDB Indexes

The following indexes are automatically created:

1. **ConversationSession**:
   - Unique index on `sessionId`

2. **ConversationEvent**:
   - Unique compound index on `(sessionId, eventId)`
   - Compound index on `(sessionId, timestamp)`

## Error Handling

The service returns appropriate HTTP status codes:

- `200 OK`: Successful operation
- `201 Created`: Resource created
- `400 Bad Request`: Validation error
- `404 Not Found`: Resource not found
- `500 Internal Server Error`: Server error

Error response format:
```json
{
  "statusCode": 404,
  "timestamp": "2024-01-01T00:00:00.000Z",
  "message": "Session with ID abc123 not found"
}
```

## Design Decisions

See [DESIGN.md](./DESIGN.md) for detailed architecture decisions, idempotency strategies, concurrency handling, and scaling approach.

## License

UNLICENSED


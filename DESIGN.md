# Design Document

## Architecture Overview

This service follows a clean, layered architecture with clear separation of concerns:

- **Controllers**: Handle HTTP requests/responses, validation, and routing
- **Services**: Contain business logic and orchestration
- **Repositories**: Abstract database operations
- **Schemas**: Define MongoDB document structure and indexes

---

## Idempotency

### POST /sessions

**Strategy**: Check-then-create with atomic upsert

1. First, check if a session with the given `sessionId` exists
2. If exists, return it immediately (idempotent behavior)
3. If not, use MongoDB's `findOneAndUpdate` with `upsert: true` for atomic creation

**Concurrency Handling**:
- The unique index on `sessionId` prevents duplicate sessions
- `findOneAndUpdate` with `upsert: true` is atomic, ensuring only one session is created even under concurrent requests
- If two concurrent requests both try to create the same session:
  - Both will initially not find the session
  - The first to execute `findOneAndUpdate` will create it
  - The second will update the existing session (no-op if data is identical) and return it

**Why this works**:
- MongoDB's unique index ensures no duplicates at the database level
- The atomic upsert operation prevents race conditions
- Returning existing sessions makes the operation idempotent

### POST /sessions/:sessionId/events

**Strategy**: Unique compound index + duplicate detection

1. Check if session exists (required for business logic)
2. Check if event already exists by `(sessionId, eventId)`
3. If exists, return it (idempotent behavior)
4. If not, attempt to create the event
5. Catch duplicate key errors (E11000) and fetch the existing event

**Concurrency Handling**:
- Unique compound index on `(sessionId, eventId)` prevents duplicates at the database level
- Pre-check for existing event handles the common case (idempotent retry)
- Try-catch for E11000 handles concurrent requests:
  - Two concurrent requests both check and don't find the event
  - Both attempt to create it
  - The first succeeds
  - The second gets E11000 (duplicate key error)
  - We catch it and fetch the event created by the first request
  - Both requests return the same event (idempotent)

**Why this works**:
- Database-level uniqueness constraint is the source of truth
- Pre-check optimizes for the common case (no duplicate)
- Error handling ensures correctness even under concurrency

### POST /sessions/:sessionId/complete

**Strategy**: Idempotent status check

1. Check if session exists
2. If status is already `completed`, return as-is (idempotent)
3. Otherwise, update status to `completed` and set `endedAt`

**Concurrency Handling**:
- Multiple concurrent requests to complete the same session:
  - All will read the current status
  - If not completed, all will attempt to update
  - MongoDB's atomic update ensures only one update happens
  - Subsequent reads will see the completed status
  - All requests eventually return the completed session

**Why this works**:
- Status check before update makes it idempotent
- Multiple updates to the same status are safe (idempotent)
- Atomic MongoDB updates prevent inconsistent state

---

## Concurrency Handling

### Database-Level Guarantees

1. **Unique Indexes**: Prevent duplicate data at the database level
   - `sessionId` unique index prevents duplicate sessions
   - `(sessionId, eventId)` unique compound index prevents duplicate events

2. **Atomic Operations**: MongoDB operations are atomic
   - `findOneAndUpdate` with `upsert` is atomic
   - Single-document updates are atomic

### Application-Level Strategies

1. **Optimistic Checks**: Check for existence before creating (handles common case)
2. **Error Handling**: Catch and handle duplicate key errors (handles concurrent case)
3. **Idempotent Operations**: Operations that can be safely retried

### Example: Concurrent Event Creation

```
Request A: Check event → Not found → Create event → Success
Request B: Check event → Not found → Create event → E11000 → Fetch existing → Return
```

Both requests return the same event, ensuring idempotency.

---

## Index Choices

### ConversationSession

1. **Unique Index on `sessionId`**
   - Purpose: Ensure uniqueness and fast lookups
   - Query pattern: `findOne({ sessionId })`
   - Impact: O(log n) lookup time, prevents duplicates

### ConversationEvent

1. **Unique Compound Index on `(sessionId, eventId)`**
   - Purpose: Ensure event uniqueness per session and fast existence checks
   - Query pattern: `findOne({ sessionId, eventId })`
   - Impact: Prevents duplicates, enables fast lookups

2. **Compound Index on `(sessionId, timestamp)`**
   - Purpose: Optimize queries that fetch events for a session ordered by timestamp
   - Query pattern: `find({ sessionId }).sort({ timestamp: 1 })`
   - Impact: Enables efficient sorting and pagination without in-memory sorting

**Why these indexes**:
- Cover all query patterns used by the service
- Unique indexes enforce data integrity
- Compound indexes optimize common query patterns
- Minimal index overhead (only necessary indexes)

---

## Scaling Approach

### Horizontal Scaling

1. **Stateless Service**: The service is stateless, allowing multiple instances
2. **MongoDB Sharding**: Can shard by `sessionId` for very large scale
3. **Load Balancing**: Multiple service instances behind a load balancer

### Database Scaling

1. **Read Replicas**: Use MongoDB read replicas for GET operations
2. **Sharding Strategy**: Shard by `sessionId` (natural partition key)
3. **Index Optimization**: Current indexes support efficient queries at scale

### Performance Optimizations

1. **Pagination**: Events are paginated to limit response size
2. **Indexed Queries**: All queries use indexed fields
3. **Minimal Data Transfer**: Only fetch necessary fields

### Limitations and Considerations

1. **Single MongoDB Instance**: Current setup uses a single MongoDB instance
2. **No Caching**: No caching layer (can be added for read-heavy workloads)
3. **Synchronous Operations**: All operations are synchronous (can be optimized with async processing for high throughput)

---

## Out-of-Scope Decisions

### Authentication & Authorization
- **Decision**: No authentication required
- **Rationale**: Assignment constraint
- **Future**: Add JWT or API key authentication

### Background Jobs / Queues
- **Decision**: No background processing
- **Rationale**: Assignment constraint
- **Future**: Add event processing queue for high-throughput scenarios

### External Services
- **Decision**: No external service integrations
- **Rationale**: Assignment constraint
- **Future**: Add webhooks, analytics, etc.

### Advanced Features
- **Not Implemented**:
  - Event versioning/history
  - Soft deletes
  - Audit logging
  - Rate limiting
  - Request tracing
  - Metrics/monitoring
  - Health checks
  - API documentation (Swagger/OpenAPI)

### Testing
- **Decision**: No test suite included
- **Rationale**: Focus on implementation quality
- **Future**: Add unit tests, integration tests, E2E tests

---

## Data Model Decisions

### Immutable Events
- Events are immutable once created
- No update/delete operations on events
- Ensures audit trail integrity

### Session Status Flow
- `initiated` → `active` → `completed` or `failed`
- No explicit state machine enforcement (can be added)
- Status updates are idempotent

### Metadata Field
- Flexible `object` type for extensibility
- No schema validation (can be added if needed)
- Allows future extensions without schema changes

---

## Error Handling

### HTTP Status Codes
- `200 OK`: Successful GET, idempotent POST operations
- `201 Created`: New resource created (events)
- `404 Not Found`: Session not found
- `400 Bad Request`: Validation errors
- `500 Internal Server Error`: Unexpected errors

### Error Response Format
```json
{
  "statusCode": 404,
  "timestamp": "2024-01-01T00:00:00.000Z",
  "message": "Session with ID abc123 not found"
}
```

---

## Future Enhancements

1. **Caching**: Redis cache for frequently accessed sessions
2. **Event Streaming**: Kafka/RabbitMQ for event processing
3. **Analytics**: Aggregation pipeline for session analytics
4. **Webhooks**: Notify external systems on session completion
5. **Rate Limiting**: Protect against abuse
6. **Monitoring**: Prometheus metrics, distributed tracing
7. **API Documentation**: Swagger/OpenAPI specification
8. **Testing**: Comprehensive test suite
9. **Validation**: Enhanced metadata schema validation
10. **Soft Deletes**: Archive instead of hard delete


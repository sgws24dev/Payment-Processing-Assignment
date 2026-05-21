# Payment Processing System

A production-grade payment processing backend built with Node.js, Express, TypeScript, PostgreSQL, Redis, and BullMQ. Demonstrates distributed system reliability patterns including idempotency, optimistic concurrency control, exponential backoff retries, queue-based async processing, and webhook handling.

## Architecture

```
Client
  │
  ▼
Payment API ───► Idempotency Check
  │
  ▼
Store PENDING Payment (PostgreSQL)
  │
  ▼
BullMQ Queue (Redis)
  │
  ▼
Worker ───► Optimistic Lock (version)
  │
  ▼
Fake Gateway Simulator ───► Success / Failure / Timeout
  │
  ▼
Update Status ───► SUCCESS | FAILED
  │
  ▼
Webhook Callback ───► State Validation
```

## Tech Stack

| Component          | Technology       |
| ------------------ | ---------------- |
| Runtime            | Node.js          |
| Language           | TypeScript       |
| Framework          | Express          |
| Storage            | In-memory (Map)  |
| Queue              | BullMQ           |
| Queue Backend      | Redis            |
| Logging            | Pino             |
| Testing            | Jest + Supertest |

## Key Features

### 1. Idempotency
- `Idempotency-Key` header uniquely identifies each request
- Database-level unique constraint on `idempotencyKey`
- Duplicate requests return the original response without side effects

### 2. Concurrency Control (Optimistic Locking)
- Each `Payment` row has a `version` integer
- Updates use `updateMany` with `WHERE version = expectedVersion`
- Conflicting workers detect failure via zero rows affected

### 3. Retry Logic with Exponential Backoff
- BullMQ native retry with configurable `attempts` and exponential `backoff`
- Default: 3 attempts with 2s, 4s, 8s delays
- Each attempt and response is persisted in `PaymentAttempt` table

### 4. External Gateway Simulation
- `FakeGateway` simulates real-world provider behavior:
  - 60% success
  - 25% failure
  - 15% timeout / exception
- Random delay between 500ms–4500ms

### 5. Webhook Handling
- Idempotent processing (ignores duplicate SUCCESS callbacks)
- State validation (rejects FAILED → SUCCESS transitions)
- Version-based optimistic locking prevents race conditions

### 6. Queue-Based Async Processing
- Payments are processed asynchronously via BullMQ workers
- API returns immediately after persistence
- Background worker handles gateway interaction and retries

## API Endpoints

### Create Payment
```
POST /api/payments
Headers:
  Idempotency-Key: <unique-key>

Body:
{
  "amount": 1000,
  "currency": "INR",
  "customerId": "CUS001"
}
```

### Get Payment
```
GET /api/payments/:id
```

### Retry Payment
```
POST /api/payments/:id/retry
```

### Webhook (from simulated gateway)
```
POST /api/webhooks/payment

Body:
{
  "paymentId": "<uuid>",
  "status": "SUCCESS" | "FAILED",
  "transactionId": "<optional>",
  "timestamp": "2026-01-01T00:00:00Z"
}
```

### Health Check
```
GET /health
```

## Getting Started

### Prerequisites
- Node.js >= 18
- Redis (for BullMQ queue)

### Setup

```bash
# Install dependencies
npm install

# Start Redis (separate terminal)
redis-server

# Start the server
npm run dev
```

### Run Tests

```bash
npm test
```

## Project Structure

```
src/
├── config/          # App config, Prisma client, Redis connection
├── controllers/     # Request handlers
├── gateways/        # External payment gateway simulation
├── logger/          # Pino structured logging
├── middleware/      # Idempotency middleware
├── queues/          # BullMQ queue definitions
├── repositories/    # Data access layer (Prisma)
├── routes/          # Express route definitions
├── services/        # Business logic (Payment, Webhook, Processing)
├── types/           # TypeScript types and enums
├── utils/           # Utility functions
├── validators/      # Zod request schemas
├── workers/         # BullMQ background workers
└── app.ts           # Express app entry point
```

## Data Model (In-Memory)

### Payment
| Field                  | Type     | Notes                            |
| ---------------------- | -------- | -------------------------------- |
| id                     | UUID     | Primary key                      |
| idempotencyKey         | String   | **Unique** (indexed)             |
| amount                 | number   |                                  |
| currency               | string   |                                  |
| customerId             | string   |                                  |
| status                 | enum     | PENDING / PROCESSING / SUCCESS / FAILED |
| retryCount             | number   | Default 0                        |
| externalTransactionId  | string?  | Nullable                         |
| version                | number   | Optimistic lock counter          |
| createdAt              | Date     |                                  |
| updatedAt              | Date     |                                  |

### PaymentAttempt
| Field      | Type     | Notes                 |
| ---------- | -------- | --------------------- |
| id         | UUID     | Primary key           |
| paymentId  | UUID     | FK to Payment         |
| attemptNo  | number   | Retry attempt number  |
| status     | string   | SUCCESS / FAILED      |
| response   | string?  | Raw gateway response  |
| createdAt  | Date     |                       |

All data is stored in-memory using `Map` collections in `src/config/dataStore.ts`. The repository abstraction allows swapping to any database (PostgreSQL, MongoDB, etc.) without changing business logic.

## Reliability & Edge Case Handling

| Scenario                    | Handling                                     |
| --------------------------- | -------------------------------------------- |
| Duplicate requests          | Idempotency-Key + DB unique constraint        |
| Race conditions             | Optimistic locking via version column         |
| Gateway timeout             | Retry with exponential backoff                |
| Gateway failure             | Persisted to PaymentAttempt, retry queued     |
| Max retries exhausted       | Payment stays FAILED, manual retry endpoint   |
| Duplicate webhooks          | State check (skip if already SUCCESS)        |
| Conflicting webhooks        | Reject invalid transitions (FAILED → SUCCESS) |
| Early webhook (before DB)   | Version-based optimistic lock                 |
| Worker crash mid-process    | BullMQ automatic retry with backoff           |

## Future Enhancements

- Circuit breaker pattern (e.g., Opossum) to prevent hammering a failing gateway
- Rate limiting per customer or API key
- Dead letter queue for payments that exhaust retries
- Outbox pattern for reliable event publishing
- Docker Compose for one-command local setup
- Swagger/OpenAPI documentation
- Metrics and tracing (Prometheus + OpenTelemetry)

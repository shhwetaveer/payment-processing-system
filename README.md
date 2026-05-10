# Payment Gateway Simulator

A backend system that simulates real-world payment gateway behavior with retry logic, idempotency, concurrency control, and webhook handling.

Built with Node.js, Express, Prisma, and SQLite.

---

## Features

- **Payment Lifecycle** — Payments flow through `PENDING → PROCESSING → SUCCESS / FAILED`
- **Retry Logic** — Failed payments are retried with exponential backoff (configurable attempts)
- **Idempotency** — Duplicate requests return the same payment, no duplicates created
- **Concurrency Control** — In-memory locking prevents parallel processing of the same payment
- **Gateway Simulation** — Mock gateway with random success (70%), failure (20%), and timeout (10%)
- **Webhook Handling** — Handles normal, duplicate, and conflicting webhook callbacks
- **Logging** — Full lifecycle logging with Winston (console + file)
- **Validation** — Request validation with Zod

---

## Tech Stack

- **Runtime** — Node.js
- **Framework** — Express.js
- **ORM** — Prisma
- **Database** — SQLite
- **Logging** — Winston
- **Validation** — Zod
- **Testing** — Jest + Supertest

---

## Getting Started

### Prerequisites
- Node.js v18+
- npm

### Installation

```bash
git clone https://github.com/your-username/payment-gateway-simulator.git
cd payment-gateway-simulator
npm install
```

### Setup Environment

```bash
cp .env.example .env
```

### Run Database Migration

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### Start the Server

```bash
node server.js
```

Server runs at `http://localhost:3000`

---

## API Endpoints

### Payments

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/payments` | Create a new payment |
| POST | `/api/v1/payments/:id/process` | Process a payment |
| GET | `/api/v1/payments/:id` | Get payment by ID |
| GET | `/api/v1/payments` | Get all payments |

### Webhooks

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/webhooks` | Handle webhook callback |

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health check |

---

## Usage Examples

### Create a Payment

```bash
POST /api/v1/payments
Content-Type: application/json
Idempotency-Key: unique-key-123

{
  "amount": 99.99,
  "currency": "USD"
}
```

### Process a Payment

```bash
POST /api/v1/payments/:id/process
```

### Handle Webhook

```bash
POST /api/v1/webhooks
Content-Type: application/json

{
  "paymentId": "your-payment-id",
  "eventType": "PAYMENT_SUCCESS",
  "payload": {
    "gatewayRef": "GW-123456"
  }
}
```

---

## Payment States
PENDING → PROCESSING → SUCCESS
↘ FAILED (after max retries)

---

## Retry Logic

Failed payments are automatically retried using exponential backoff:

- Attempt 1 fails → retry in 2 seconds
- Attempt 2 fails → retry in 4 seconds
- Attempt 3 fails → permanently FAILED

---

## Running Tests

```bash
npm test
```

---

## Project Structure

```
src/
├── config/         # App configuration
├── controllers/    # Route handlers
├── db/             # Prisma client
├── middleware/     # Validation, error handling
├── routes/         # API routes
├── services/       # Business logic
└── utils/          # Logger, async lock
tests/              # Jest test suites
prisma/             # Database schema & migrations
logs/               # Winston log files
```
---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | Server port |
| NODE_ENV | development | Environment |
| DATABASE_URL | file:./dev.db | SQLite database path |
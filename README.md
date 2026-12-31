# Convolution XII — Standalone Notification & Email System

A standalone, extractable notification and simulated email module built for **Convolution XII** using Next.js App Router, TypeScript, Node.js Route Handlers, PostgreSQL, Drizzle ORM, Zod, and Vitest.

> **Simulation only:** This project uses synthetic participants (`.example` addresses) and a mock email provider. It does **not** send real emails, require paid API keys, or store real participant data.

---

## Features

- **7 supported notification flows** (each creates an in-app notification + queued email job):
  1. `email_verification` — Email verification token and link
  2. `welcome` — Welcome email for a synthetic participant
  3. `team_invitation` — Creates a pending team invitation and notifies the invitee
  4. `team_invitation_accepted` — Marks an invitation accepted and notifies the user
  5. `registration_confirmation` — Creates a confirmed event registration and code
  6. `deadline_reminder` — Upcoming submission deadline alert
  7. `result_announcement` — Event standings and judge remarks
- **In-app inbox** (`/inbox` and dashboard preview) with read/unread filtering, mark-one-read, and mark-all-read actions
- **Reusable HTML & plain-text email templates** with HTML escaping and in-dashboard preview modal
- **Mock email provider** supporting deterministic success, per-job simulated failures, batch outage simulation, custom error reasons, and optional fail-rate injection
- **Retry tracking & limits** with per-attempt audit history (`email_delivery_attempts`) and `409 RETRY_LIMIT_EXCEEDED` enforcement once `attemptCount >= maxAttempts`
- **Live delivery & inbox statistics** updated after every action
- **Real PostgreSQL migrations** generated with Drizzle Kit and verified in Vitest using embedded PostgreSQL (PGlite WASM)

---

## Project Structure

Core business logic is intentionally decoupled from Next.js Route Handlers so `src/modules/email` and `src/modules/notifications` can be extracted into another repository later.

```text
.
├── drizzle/                      # Generated PostgreSQL SQL migrations & metadata
├── src/
│   ├── db/
│   │   ├── schema.ts             # Drizzle pg-core enums, 7 tables, and types
│   │   ├── index.ts              # pg Pool + Drizzle db factory
│   │   ├── migrate.ts            # Migration runner CLI script
│   │   ├── seed-data.ts          # Reusable synthetic seed/reset logic
│   │   └── seed.ts               # CLI wrapper for db:seed and db:reset
│   ├── modules/
│   │   ├── email/
│   │   │   ├── types.ts          # EmailProvider interface & message/result types
│   │   │   ├── mock-provider.ts  # MockEmailProvider (simulates send & failure)
│   │   │   ├── index.ts          # Provider factory (ready for Resend/SES adapters)
│   │   │   └── templates/
│   │   │       ├── layout.ts     # Shared Convolution XII HTML & text layouts
│   │   │       └── index.ts      # Templates for all 7 notification types
│   │   └── notifications/
│   │       ├── constants.ts      # Types, labels, descriptions, env defaults
│   │       ├── errors.ts         # Domain errors (NotFound, Conflict, RetryLimit)
│   │       ├── schemas.ts        # Zod schemas for validation
│   │       ├── repository.ts     # Drizzle data access layer
│   │       ├── service.ts        # Core notification, delivery & retry logic
│   │       └── index.ts          # Module barrel & factory
│   ├── lib/
│   │   ├── http.ts               # Route response & Zod/domain error mapping
│   │   └── types.ts              # Shared UI DTO types
│   ├── components/
│   │   ├── NavBar.tsx
│   │   ├── DashboardClient.tsx   # Testing dashboard UI
│   │   └── InboxClient.tsx       # Dedicated inbox UI
│   └── app/
│       ├── layout.tsx
│       ├── globals.css
│       ├── page.tsx              # Entry page linking to /dashboard & /inbox
│       ├── dashboard/page.tsx
│       ├── inbox/page.tsx
│       └── api/                  # Thin Zod-validated Route Handlers
│           ├── users/route.ts
│           ├── stats/route.ts
│           ├── notifications/
│           │   ├── route.ts
│           │   ├── trigger/route.ts
│           │   ├── read-all/route.ts
│           │   └── [id]/read/route.ts
│           └── email-jobs/
│               ├── route.ts
│               ├── process/route.ts
│               └── [id]/retry/route.ts
├── tests/                        # Vitest integration & unit tests (PGlite PG)
├── docker-compose.yml            # Optional local PostgreSQL 16 service
├── drizzle.config.ts
├── .env.example
└── vitest.config.ts
```

---

## Prerequisites

- **Node.js** 20+ (tested on Node v22)
- **npm** 10+
- **PostgreSQL** 15+ (local install, Docker Desktop with `docker compose`, or any free-tier PostgreSQL database) for running the Next.js app locally.
  - Note: Running `npm test` does **not** require an external PostgreSQL server because Vitest uses embedded PostgreSQL via `@electric-sql/pglite`.

---

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

   *(On Windows PowerShell with restricted script execution policies, use `npm.cmd install`.)*

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Start PostgreSQL (if you don't already have a local instance running):

   ```bash
   docker compose up -d
   ```

   Or point `DATABASE_URL` in `.env` to your local/free-tier PostgreSQL database.

4. Apply migrations and seed synthetic demo data:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000/dashboard` or `http://localhost:3000/inbox`.

---

## Environment Variables

See `.env.example`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/convolution_notifications` | PostgreSQL connection string used by the app and migration/seed scripts |
| `EMAIL_PROVIDER` | `mock` | Active email adapter (`mock` is enabled; `resend`/`ses` throw a clear stub error until implemented) |
| `EMAIL_FROM_ADDRESS` | `notifications@convolution-xii.example` | Simulated sender address |
| `EMAIL_FROM_NAME` | `Convolution XII Notifications` | Simulated sender display name |
| `EMAIL_MAX_ATTEMPTS` | `3` | Default maximum delivery attempts per email job (1–10) |
| `MOCK_EMAIL_FAIL_RATE` | `0` | Optional random failure rate (`0`–`1`) for the mock provider |
| `MOCK_EMAIL_ALWAYS_FAIL` | `false` | Force every mock delivery attempt to fail unless overridden per job |

---

## Database Commands

| Command | Description |
| --- | --- |
| `npm run db:generate` | Generate a new SQL migration in `drizzle/` from `src/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations from `drizzle/` to `DATABASE_URL` |
| `npm run db:push` | Push schema directly during rapid prototyping (alternative to migrations) |
| `npm run db:seed` | Idempotently seed synthetic users, teams, invitations, registrations, notifications, and email jobs |
| `npm run db:reset` | Delete all rows (in FK-safe order) and re-seed fresh synthetic data |
| `npm run db:studio` | Launch Drizzle Studio to inspect tables locally |

---

## Running Tests & Checks

```bash
npm test            # Run Vitest suite (uses real PostgreSQL via PGlite + generated migrations)
npm run test:watch  # Watch mode
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run build       # Production Next.js build verification
```

Test coverage includes:
- HTML and plain-text template rendering + XSS escaping (`tests/email-templates.test.ts`)
- Mock provider success, failure simulation, fail rate, and unconfigured provider rejection (`tests/mock-provider.test.ts`)
- All 7 notification flows creating expected in-app notifications, email jobs, and linked domain records (`tests/notification-flows.test.ts`)
- Batch processing, simulated delivery failures, retries, recovery, and retry-limit enforcement (`tests/delivery-and-retries.test.ts`)
- Read/unread inbox transitions and live aggregate statistics (`tests/inbox-and-stats.test.ts`)
- API route validation errors (Zod `400`, malformed JSON, invalid UUIDs) and full HTTP lifecycle (`tests/api-routes.test.ts`)

---

## Using the Testing Dashboard & Inbox

1. **Select a dummy user** in the top-right selector of `/dashboard`.
2. **Trigger notifications**: Choose any of the 7 flow cards. Optionally:
   - Pick a team and event name
   - Adjust **Max attempts** (e.g., set to `2` to quickly test retry exhaustion)
   - Enable **Simulate email failure on send** with a custom error message
   - Enable **Process immediately after queueing** (or leave unchecked to inspect the `queued` state first)
3. **Process queued jobs**: Click **Process Queued Jobs** (toggle **Fail batch** to simulate an outage during processing).
4. **Inspect templates & attempts**: Click **Preview Email** to view the sandboxed HTML or plain-text rendering, and **History (N)** to inspect every delivery attempt recorded in `email_delivery_attempts`.
5. **Test retries & limits**: Click **Retry (Fail)** to consume attempts until `Limit Reached`, or **Retry (Succeed)** to recover a failed job.
6. **Manage inbox**: Mark items read individually or click **Mark all read**, or open `/inbox` for full type and unread filtering.
7. **Watch stats update**: Total jobs, queued, sent, failed, exhausted retries, success rate, and unread counts refresh automatically after every action.

---

## API Endpoints

All routes validate input with Zod and return structured errors:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [{ "path": "userId", "message": "Must be a valid UUID" }]
  }
}
```

### `GET /api/users`
Returns seeded synthetic users and teams for the dashboard selector.

### `POST /api/notifications/trigger`
Triggers a notification flow, creating an in-app notification and a queued (or immediately processed) email job.

```bash
curl -X POST http://localhost:3000/api/notifications/trigger \
  -H "Content-Type: application/json" \
  -d '{
    "type": "team_invitation",
    "userId": "11111111-1111-4111-8111-111111111102",
    "teamId": "22222222-2222-4222-8222-222222222201",
    "simulateFailure": false,
    "maxAttempts": 3,
    "processImmediately": false
  }'
```

Supported `type` values: `email_verification`, `welcome`, `team_invitation`, `team_invitation_accepted`, `registration_confirmation`, `deadline_reminder`, `result_announcement`.

### `GET /api/notifications`
Lists in-app notifications. Optional query params: `userId`, `type`, `unreadOnly=true|false`, `limit`.

```bash
curl "http://localhost:3000/api/notifications?userId=11111111-1111-4111-8111-111111111101&unreadOnly=true"
```

### `PATCH /api/notifications/:id/read`
Marks a single notification as read (optional JSON body `{ "userId": "<uuid>" }` to scope ownership).

```bash
curl -X PATCH http://localhost:3000/api/notifications/<notification-id>/read \
  -H "Content-Type: application/json" \
  -d '{}'
```

### `PATCH /api/notifications/read-all` *(also accepts `POST`)*
Marks all unread notifications for a user as read.

```bash
curl -X PATCH http://localhost:3000/api/notifications/read-all \
  -H "Content-Type: application/json" \
  -d '{ "userId": "11111111-1111-4111-8111-111111111101" }'
```

### `GET /api/email-jobs`
Lists email jobs hydrated with their delivery attempt histories. Optional query params: `status=queued|sent|failed`, `userId`, `type`, `limit`.

### `POST /api/email-jobs/process`
Processes queued mock email jobs. Optional body: `{ "limit": 25, "simulateFailure": true, "failureReason": "Simulated outage" }`.

```bash
curl -X POST http://localhost:3000/api/email-jobs/process \
  -H "Content-Type: application/json" \
  -d '{ "limit": 25 }'
```

### `POST /api/email-jobs/:id/retry`
Retries a `failed` email job if `attemptCount < maxAttempts`. Returns `409 Conflict` if already sent, still queued, or if retry limit is exhausted.

```bash
curl -X POST http://localhost:3000/api/email-jobs/<job-id>/retry \
  -H "Content-Type: application/json" \
  -d '{ "simulateFailure": false }'
```

### `GET /api/stats`
Returns live email delivery metrics, attempt totals, success rate, type breakdown, and inbox read/unread counts. Optional query param: `userId`.

---

## Database Schema Overview

Defined in `src/db/schema.ts` (PostgreSQL via Drizzle ORM):

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `users` | Synthetic test participants | `id`, `email` (unique), `full_name`, `handle` (unique), `role`, `email_verified` |
| `teams` | Synthetic event teams | `id`, `name`, `code` (unique), `event_name`, `owner_id` -> `users.id` |
| `invitations` | Team invite lifecycle | `id`, `team_id` -> `teams.id`, `inviter_id`, `invitee_user_id`, `status` (`pending`/`accepted`/`declined`), `token` |
| `registrations` | Event registrations | `id`, `user_id` -> `users.id`, `team_id` -> `teams.id`, `event_name`, `status`, `registration_code` |
| `in_app_notifications` | User inbox items | `id`, `user_id` -> `users.id`, `type`, `title`, `message`, `metadata` (jsonb), `is_read`, `read_at` |
| `email_jobs` | Outbound email queue & state | `id`, `user_id`, `notification_id`, `type`, `subject`, `html_body`, `text_body`, `status` (`queued`/`sent`/`failed`), `attempt_count`, `max_attempts`, `last_error`, `simulate_failure`, `provider_message_id` |
| `email_delivery_attempts` | Per-attempt audit log | `id`, `email_job_id` -> `email_jobs.id`, `attempt_number`, `provider`, `status` (`sent`/`failed`), `provider_message_id`, `error_message`, `duration_ms`, `attempted_at` |

---

## Mock Email Provider & Future Resend / Amazon SES Adapters

All email sending goes through the `EmailProvider` interface in `src/modules/email/types.ts`:

```ts
export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
}
```

- **`MockEmailProvider`** (`src/modules/email/mock-provider.ts`) implements this interface without network calls. It supports:
  - Deterministic per-message failure via `message.simulation.shouldFail` and `failureReason`
  - Global simulation via `MOCK_EMAIL_ALWAYS_FAIL=true` or `MOCK_EMAIL_FAIL_RATE`
  - In-memory inspection via `provider.sentMessages` (used in unit tests)
- **Adding Resend or Amazon SES later:**
  1. Create `src/modules/email/providers/resend-provider.ts` (or `ses-provider.ts`) implementing `EmailProvider`.
  2. Read API keys/region from server-side environment variables inside that adapter only.
  3. Register the new adapter inside the `switch` statement in `createEmailProvider()` in `src/modules/email/index.ts`.
  4. Set `EMAIL_PROVIDER=resend` (or `ses`) in your deployment environment. No changes are required in `NotificationService`, `NotificationRepository`, templates, or API routes.

---

## Extracting Into Another Repository

To integrate this module into the main Convolution XII repository:
1. Copy `src/modules/email` and `src/modules/notifications`.
2. Merge the table definitions from `src/db/schema.ts` into the host Drizzle schema and generate a migration.
3. Instantiate `createNotificationService({ db, emailProvider })` using the host's database client and chosen `EmailProvider`.
4. Mount the thin Route Handlers from `src/app/api/**` behind your host app's authentication and authorization middleware.

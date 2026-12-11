# Infrastructure & Operations

## CI/CD Pipeline (GitHub Actions)

We use GitHub Actions for Continuous Integration. The configuration is located at `.github/workflows/ci.yml`.

### Triggers
-   **Push** to `main` or `master` branches.
-   **Pull Request** to `main` or `master` branches.

### Jobs
The pipeline currently runs the following steps:
1.  **Checkout Code**: Fetches the latest code.
2.  **Setup Node.js**: Installs Node 22.
3.  **Install Dependencies**: Runs `npm ci` for a clean install.
4.  **Run Tests**: Executes `npm test` (Jest) in non-watch mode.
5.  **Typecheck**: App (`npx tsc --noEmit`) and tests (`npx tsc --project tsconfig.tests.json --noEmit`).
6.  **Local Backend Load Regression**: Runs `node scripts/load-inbox.mjs`.
7.  **Build Web**: Executes `npm run build:web`.
8.  **Export Android / iOS**: Validates both native bundles with `expo export`.

## Logging & Monitoring

### LoggerService
We use a centralized `LoggerService` (`src/core/services/LoggerService.ts`) for all logging instead of scattered `console` calls in feature code.

### Error tracking
Sentry/Crashlytics integration is **planned but not wired up yet** (see the TODO in
`LoggerService.ts`); there is no DSN configuration in the codebase today. Do not add
`EXPO_PUBLIC_*` monitoring keys until the integration exists.

## Environment Setup

Network endpoints have in-code defaults in `src/core/config.ts` (single source of truth),
so a fresh clone runs without any `.env`. Optional variables are documented in
[`.env.example`](../.env.example) at the repository root:

```bash
# .env (optional, git-ignored)
EXPO_PUBLIC_INBOX_API_URL=http://localhost:3000/api/inbox  # web only; default: same-origin /api/inbox
```

Server-only variables for the Vercel inbox function (`api/inbox.ts`) — set them in the
hosting provider, **never** with an `EXPO_PUBLIC_` prefix:

```bash
TOBBIT_CACHE_REST_URL=https://your-redis-rest-endpoint
TOBBIT_CACHE_REST_TOKEN=...
```

`INBOX_PORT` overrides the local inbox dev server port (`scripts/inbox-server.mjs`, default 3000).

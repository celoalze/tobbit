# Infrastructure & Operations

## CI/CD Pipeline (GitHub Actions)

We use GitHub Actions for Continuous Integration. The configuration is located at `.github/workflows/ci.yml`.

### Triggers
-   **Push** to `main` or `master` branches.
-   **Pull Request** to `main` or `master` branches.

### Jobs
The pipeline currently runs the following steps:
1.  **Checkout Code**: Fetches the latest code.
2.  **Setup Node.js**: Installs Node v18.
3.  **Install Dependencies**: Runs `npm ci` for a clean install.
4.  **Run Tests**: Executes `npm test` (Jest).
5.  **Lint**: Executes `npm run lint`.

## Logging & Monitoring

### LoggerService
We use a centralized `LoggerService` (`src/core/services/LoggerService.ts`) for all logging.

**Do not use `console.log` directly.** Use the logger instead:

```typescript
import { logger } from '@/core/services/LoggerService';

logger.info('User logged in', { userId: '123' });
logger.error('Failed to fetch feed', error);
```

### Sentry Integration
We use **Sentry** for error tracking and performance monitoring in production.

#### Configuration
The logger automatically sends data to Sentry based on the log level:
-   `error`: Captures Exception or Message in Sentry.
-   `warn`: Adds a Breadcrumb (Warning level).
-   `info`: Adds a Breadcrumb (Info level).

#### Environment Variables
You must configure the Sentry DSN in your environment variables (e.g., `.env`):

```bash
EXPO_PUBLIC_SENTRY_DSN=https://your-dsn@sentry.io/project-id
```

## Environment Setup
The project uses Expo's environment variable system (`EXPO_PUBLIC_`). ensure you have a `.env` file in the root for local development.

```bash
# .env example
EXPO_PUBLIC_API_URL=https://bsky.social
EXPO_PUBLIC_SENTRY_DSN=...
```

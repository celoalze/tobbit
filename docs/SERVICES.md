# Service Layer Guidelines

The Service Layer is the heart of the application's business logic. It sits between the UI and the Data Layer (Adapters).

## Responsibilities
1.  **Orchestration**: Coordinate multiple API calls if necessary (e.g., fetch list + fetch details).
2.  **Validation**: Ensure data integrity using Zod schemas.
3.  **Transformation**: Convert raw API responses into UI-friendly formats.
4.  **Error Handling**: Catch low-level errors and throw domain-specific errors.

## Creating a New Service

### 1. Define the Service Class
Create a new file in `src/core/services/`. The class should accept an Adapter in its constructor.

```typescript
import { BlueskyAdapter } from '../api/adapters/BlueskyAdapter';
import { z } from 'zod';

export class ExampleService {
  private adapter: BlueskyAdapter;

  constructor(adapter: BlueskyAdapter) {
    this.adapter = adapter;
  }
  
  // Methods...
}
```

### 2. Define Zod Schemas
Define schemas for **Inputs** (parameters) and **Outputs** (API responses).

```typescript
const ParamsSchema = z.object({
  id: z.string().min(1),
});

const ResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
}).passthrough(); // Use passthrough() to allow extra fields without crashing
```

### 3. Implement Methods
Wrap logic in `try/catch` blocks. Use `logger` to log key events.

```typescript
import { logger } from './LoggerService';

public async getData(params: { id: string }) {
  try {
    // 1. Validate Input
    const validatedParams = ParamsSchema.parse(params);
    
    logger.info('[ExampleService] Fetching data', validatedParams);

    // 2. Call Adapter
    const rawData = await this.adapter.getData(validatedParams.id);

    // 3. Validate Output (Use safeParse for resilience)
    const result = ResponseSchema.safeParse(rawData);
    
    if (!result.success) {
      logger.warn('[ExampleService] Validation failed', result.error);
      return rawData; // Fallback or throw based on severity
    }

    return result.data;
  } catch (error) {
    logger.error('[ExampleService] Failed', error);
    throw error;
  }
}
```

## Existing Services

| Service | Responsibility |
| :--- | :--- |
| `AuthService` | Login, Logout, Session management. |
| `FeedService` | Fetching timelines, custom feeds, and post threads. |
| `ProfileService` | User profiles, author feeds, likes. |
| `NotificationService` | Fetching and counting notifications. |
| `SearchService` | Searching for actors, posts, and feeds. |
| `BookmarkService` | Managing saved posts. |
| `LoggerService` | Centralized logging (Console + Sentry). |

## Best Practices
-   **No UI Logic**: Services should return data, not React components or hooks.
-   **Stateless**: Services should generally be stateless. State belongs in React Context or React Query.
-   **Dependency Injection**: Always pass the adapter in the constructor. Do not instantiate `new BlueskyAdapter()` inside the service methods.

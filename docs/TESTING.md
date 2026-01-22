# Testing Guidelines

We use **Jest** for unit testing our Service Layer. Tests ensure that our business logic is correct, robust, and handles errors gracefully.

## Running Tests

Run all tests:
```bash
npm test
```

Run specific test file:
```bash
npx jest src/core/services/__tests__/AuthService.test.ts
```

Run with watch mode (dev):
```bash
npm test -- --watch
```

## Structure
Tests are located in `__tests__` directories near the code they test.
Example: `src/core/services/__tests__/`.

## Mocking Strategies

Since we use Dependency Injection, we can easily mock the `BlueskyAdapter` to isolate our Service tests.

### 1. Mock the Adapter Class
```typescript
import { BlueskyAdapter } from '../../api/adapters/BlueskyAdapter';
jest.mock('../../api/adapters/BlueskyAdapter');
```

### 2. Setup Mocks in `beforeEach`
```typescript
let service: MyService;
let mockAdapter: jest.Mocked<BlueskyAdapter>;

beforeEach(() => {
  jest.clearAllMocks();
  // Cast the mock to the proper type
  mockAdapter = new BlueskyAdapter() as jest.Mocked<BlueskyAdapter>;
  service = new MyService(mockAdapter);
});
```

### 3. Mock Return Values
```typescript
const mockData = { id: '123' };
mockAdapter.getData.mockResolvedValue(mockData);

// Or for nested properties like rawAgent
Object.defineProperty(mockAdapter, 'rawAgent', {
  get: () => ({
    someMethod: jest.fn().mockResolvedValue(...),
  }),
});
```

## What to Test?

1.  **Success Paths**: Ensure the service returns the expected data when the API call succeeds.
2.  **Parameter Validation**: Ensure the service throws or handles errors when input parameters are invalid (Zod checks).
3.  **Error Handling**: Ensure the service propagates or handles API errors correctly (e.g., Network Error).
4.  **Data Transformation**: Check that the output format matches what the UI expects.

## CI/CD Integration
Tests are automatically run on GitHub Actions for every Pull Request. See `INFRASTRUCTURE.md` for details.

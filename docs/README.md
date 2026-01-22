# Takaka Developer Documentation

Welcome to the developer documentation for Takaka. This guide covers the architecture, patterns, and infrastructure used in the project.

## 📚 Contents

1.  **[Architecture Overview](./ARCHITECTURE.md)**
    *   High-level structure (UI, Service, Data layers).
    *   Key design patterns (Service-Adapter).
    *   Directory organization.

2.  **[Project Structure & Features](./PROJECT_STRUCTURE.md)**
    *   How to structure the project.
    *   Feature module pattern (Vertical Slices).
    *   Adding new features and sub-features.

3.  **[Design System](./DESIGN_SYSTEM.md)**
    *   Design tokens (Colors, Typography, Spacing).
    *   Theming system.
    *   Core UI components.

4.  **[Service Layer Guidelines](./SERVICES.md)**
    *   How to create new services.
    *   Using Zod for runtime validation.
    *   Connecting to the Bluesky Adapter.

5.  **[Testing Guidelines](./TESTING.md)**
    *   Running unit tests with Jest.
    *   Mocking strategies for adapters.
    *   Best practices for service testing.

6.  **[Infrastructure & Operations](./INFRASTRUCTURE.md)**
    *   CI/CD Pipeline (GitHub Actions).
    *   Logging strategy (LoggerService).
    *   Monitoring (Sentry).
    *   Environment variables.

## 🚀 Quick Start

1.  **Install Dependencies**: `npm install`
2.  **Run Tests**: `npm test`
3.  **Start App**: `npx expo start`

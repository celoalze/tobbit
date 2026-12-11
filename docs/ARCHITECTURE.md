# Architecture Overview

Tobbit is built using a layered architecture to ensure separation of concerns, scalability, and testability. This document outlines the core architectural principles and structure of the application.

## High-Level Architecture

The application is divided into three main layers:

1.  **Presentation Layer (UI)**: React Native components and screens.
2.  **Service Layer (Core)**: Business logic, API orchestration, and data transformation.
3.  **Data Layer (Adapters)**: Direct communication with external APIs (Bluesky/ATProto).

### Diagram

```mermaid
graph TD
    UI[Presentation Layer] --> Services[Service Layer]
    Services --> Adapter[Data Layer / Adapter]
    Adapter --> API[Bluesky API]
    Services --> Store[State Management]
```

## Directory Structure

```
src/
├── core/               # Core business logic
│   ├── services/       # Service classes (Auth, Feed, Profile, etc.)
│   ├── api/            # API adapters and interfaces
│   ├── hooks/          # Shared React hooks
│   ├── state/          # Global state (Context/Providers)
│   └── utils/          # Helper functions
├── features/           # Feature-based modules (Screen + Components)
│   ├── auth/
│   ├── feeds/
│   ├── profile/
│   └── ...
├── design/             # UI System (Theme, Typography, Reusable Components)
└── app/                # Expo Router (Navigation)
```

## Key Patterns

### 1. Service-Adapter Pattern
We use the **Service-Adapter** pattern to decouple the application from the specific implementation details of the Bluesky API.

-   **Services**: Contain business logic. They call Adapters to get data, validate it using Zod, and return clean objects to the UI.
-   **Adapters**: Handle the raw HTTP/XRPC requests to the AT Protocol. They implement the `ISocialAgent` interface, allowing for future swappability (e.g., mocking for tests or switching providers).

### 2. Runtime Validation (Zod)
All data entering the application from external sources (APIs) is validated using **Zod** schemas. This ensures type safety at runtime and prevents "undefined is not an object" crashes in the UI.

### 3. Feature-Based Organization
Code is organized by **Feature** (e.g., `features/profile`, `features/feed`). Each feature folder contains:
-   Screens (Pages)
-   Feature-specific Components
-   Feature-specific Hooks

### 4. Dependency Injection (Partial)
Services are instantiated with their dependencies (Adapters) passed in the constructor. This makes unit testing easier by allowing us to inject mock adapters.

## State Management
-   **React Query**: Used for server state (caching, loading states, pagination).
-   **Context API**: Used for global app state (Session, Theme).

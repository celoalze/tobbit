# Project Structure & Feature Modules

This guide outlines the directory structure of Takaka and the "Vertical Slice" pattern used for features.

## Root Structure

```
src/
├── app/            # Expo Router (Navigation / Screens Entry Points)
├── core/           # Core Business Logic (Services, Global State, API Adapters)
├── design/         # Design System (Theme, UI Components)
├── features/       # Feature Modules (The "Vertical Slices")
└── utils/          # Shared Utilities
```

## Feature Modules (`src/features/`)

We organize code by **feature** rather than by type. This keeps related code together (colocation), making it easier to maintain and scale.

### Anatomy of a Feature

A feature folder (e.g., `src/features/profile/`) should contain everything needed for that feature to work, excluding core services or shared UI components.

```
src/features/profile/
├── components/         # Components specific to this feature
│   ├── ProfileHeader.tsx
│   └── ProfileStats.tsx
├── hooks/              # Hooks specific to this feature
│   └── useFollowToggle.ts
├── utils/              # Utils specific to this feature
│   └── profileFormatters.ts
├── ProfileScreen.tsx   # Main Screen Component (View)
└── index.ts            # Public API (Export what is needed outside)
```

### Sub-Features

If a feature grows too large, it can be broken down into sub-features.

```
src/features/feed/
├── components/
├── hooks/
├── sub-features/
│   ├── composer/       # A complex sub-feature
│   │   ├── components/
│   │   └── Composer.tsx
│   └── reactions/
└── FeedScreen.tsx
```

## Creating a New Feature

1.  **Create Directory**: `mkdir src/features/my-new-feature`
2.  **Create Components**: Add `components/` folder for UI parts.
3.  **Create Screen**: Create `MyFeatureScreen.tsx` which assembles the components.
4.  **Connect Data**: Use **Services** (from `@/core/services`) inside your components or hooks to fetch data.
    *   *Do not make direct API calls in the feature components.* Use the Service Layer.
5.  **Export**: Export the main screen or public components in `index.ts`.
6.  **Add Route**: Add the screen to the Expo Router in `src/app/`.

## Core vs. Features vs. Design

-   **Core**: "Global" logic. Auth, API setup, Services, Global State.
-   **Design**: "Dumb" UI. Buttons, Inputs, Theme. No business logic.
-   **Features**: "Smart" UI. Connects Design components with Core data to create the user experience.

## Imports

Use absolute imports for cleanliness:

-   `@/core/...`
-   `@/features/...`
-   `@/design/...`

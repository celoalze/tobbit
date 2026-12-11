# Design System Guidelines

Tobbit uses a custom design system built with React Native and Expo. The system provides a set of tokens, themes, and reusable components to ensure consistency across the application.

## Directory Structure

```
src/design/
├── components/     # Reusable UI components (Buttons, Cards, Inputs, etc.)
├── theme/          # Theme context, hooks, and definitions
└── tokens/         # Primitive design tokens (Colors, Spacing, Typography)
```

## Tokens

Tokens are the smallest atoms of our design system. They are located in `src/design/tokens/`.

### Colors
We define a semantic color palette that adapts to Light and Dark modes.
-   **Primary**: Main brand color.
-   **Background**: Screen background.
-   **Surface**: Card/Sheet background.
-   **Text**: Primary text color.
-   **Error/Success/Warning**: Status colors.

### Spacing
We use a consistent spacing scale to manage layout and whitespace.
-   `xs` (4px), `s` (8px), `m` (16px), `l` (24px), `xl` (32px), etc.
-   Usage: `theme.spacing.m`

### Typography
We use a set of typography variants to ensure readable and hierarchical text.
-   `h1`, `h2`, `h3`: Headings
-   `body1`, `body2`: Body text
-   `caption`: Small text
-   `button`: Button labels

## Theme Usage

We use a custom `useTheme` hook to access design tokens in components.

```typescript
import { useTheme } from '@/design/theme';
import { View, Text } from 'react-native';

const MyComponent = () => {
  const theme = useTheme();

  return (
    <View style={{ backgroundColor: theme.colors.background, padding: theme.spacing.m }}>
      <Text style={{ color: theme.colors.text, fontSize: theme.typography.h1.fontSize }}>
        Hello World
      </Text>
    </View>
  );
};
```

## Core Components

We have a library of "dumb" UI components in `src/design/components/`. These components are styled according to the theme and should be used instead of raw React Native components where possible.

### Buttons
-   `Button`: Standard filled or outlined button.
-   `IconButton`: Icon-only button.

### Typography
-   `AppText`: A wrapper around `Text` that supports theme variants.

```typescript
<AppText variant="h2" color="primary">Title</AppText>
```

### Layout
-   `Row`, `Stack`: Flexbox layout helpers.
-   `Screen`: A wrapper for screen containers (handles safe area, scroll view).

### Inputs
-   `TextInput`: Themed text input.

## Adding New Components
1.  Create a new folder in `src/design/components/` (e.g., `src/design/components/badge`).
2.  Create `Badge.tsx`.
3.  Use `useTheme` for styling.
4.  Export it from `index.ts`.

# Accessibility Typography Guide

This document defines the **standard, scalable typography system** used by the app.
It ensures font-size accessibility is always available and consistent across new features.

## Goals

- Provide a single source of truth for text sizes.
- Apply user-selected font scale globally (smaller / default / larger).
- Prevent ad‑hoc sizing that bypasses accessibility.

## Golden Rules

1. **Always use `AppText` (or `Text` alias) for visible text.**
2. **Never import `Text` from `react-native`** in app UI code.
3. **Never hardcode numeric font sizes.** Use `fontSize` tokens.
4. **Inputs must respect the app font scale** (do not rely on OS scaling).

## Primary Components

- `AppText`: the main text component. Automatically applies the global scale.
- `Text`: an alias to `AppText` for convenience.
- `TextInput` / `Searchbar`: already scale internally. Custom inputs must follow the same rule.

## Token Usage (Required)

All font sizes must come from `src/design/tokens/typography.ts`.

Example:

```tsx
import { AppText } from '@/design/components/typography';
import { fontSize } from '@/design/tokens/typography';

<AppText style={{ fontSize: fontSize.sm }}>
  Secondary info
</AppText>
```

## Scaling Rules (How It Works)

- The user selects a font scale: `-1 | 0 | 1` (smaller/default/larger).
- `fontScaleMultiplier` is computed centrally.
- `AppText` multiplies both `fontSize` and `lineHeight` by the multiplier.
- Inputs apply the multiplier manually and **disable `allowFontScaling`** to avoid double scaling.

## When You Need a Custom Input

If you use `TextInput` directly, you must apply the scale:

```tsx
const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
const size = Math.round(fontSize.md * fontScaleMultiplier);

<TextInput
  allowFontScaling={false}
  style={{
    fontSize: size,
    lineHeight: Math.round(size * 1.4),
  }}
/>
```

## Do/Don't Checklist

**Do**
- Use `AppText` for every visible text node.
- Use `fontSize` tokens when you need explicit sizing.
- Use `theme.typography` variants where possible.
- Keep line-height proportional when scaling.

**Don't**
- `import { Text } from 'react-native'` in UI.
- `fontSize: 12` (or any raw number).
- `allowFontScaling={true}` on custom inputs.

## Recommended Variants

Prefer semantic variants to reduce hardcoded styling:

- `h1`, `h2`, `h3`, `h4`
- `title`, `subtitle`
- `body`, `bodyMuted`
- `caption`, `captionMuted`
- `label`

Example:

```tsx
<AppText variant="caption" color={theme.colors.textSecondary}>
  Metadata
</AppText>
```

## Common Exceptions

- **Rich text segments** that require nested styling may use `Text` from RN
  *inside* `AppText`, but must set `allowFontScaling={false}` to avoid double scaling.

## Files of Interest

- `src/design/tokens/typography.ts`
- `src/design/components/typography/AppText.tsx`
- `src/design/components/typography/Text.tsx`
- `src/design/components/inputs/TextInput.tsx`
- `src/design/components/search/Searchbar.tsx`
- `src/core/contexts/ThemeContext.tsx`

## Future Work (Optional)

- Add lint rule to ban `react-native` Text imports in UI.
- Add CI check for numeric `fontSize` in app code.

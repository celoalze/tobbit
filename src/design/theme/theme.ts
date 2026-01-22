// theme.ts - Custom Theme Creation
// Consolidated into the design system

import { layout } from '../tokens/layout';
import { spacing } from '../tokens/spacing';
import { radius } from '../tokens/radius';
import { typography, computeFontScaleMultiplier, type FontScale } from '../tokens/typography';
import {
    lightColors,
    darkColors,
    grayColors,
    themes,
    getIconInactiveColor,
    getPrimaryColor,
    getErrorColor,
    getSuccessColor,
    getWarningColor,
    semanticColors,
} from '../tokens/colors';

// Base theme structure
const baseTheme = {
    dark: false,
    mode: 'adaptive' as const,
    roundness: 4,
    animation: {
        scale: 1.0,
        defaultAnimationDuration: 220,
    },
    version: 3,
};

// Function to create theme based on selected palette
export const createTheme = (
    paletteName: string = 'light',
    isDark: boolean = false,
    fontScale: FontScale = '0'
) => {
    // 1. Try to find the requested palette in registry
    let selectedTheme = themes[paletteName];

    // 2. Validate/Fallback logic
    if (!selectedTheme) {
        // If palette doesn't exist, fallback based on mode
        selectedTheme = isDark ? themes.dark : themes.light;
    } else {
        // If palette exists but validation against mode is needed:
        if (isDark && selectedTheme.type !== 'dark') {
            selectedTheme = themes.dark;
        } else if (!isDark && selectedTheme.type !== 'light') {
            selectedTheme = themes.light;
        }
    }

    const themeColors = selectedTheme.colors;

    const fontScaleMultiplier = computeFontScaleMultiplier(fontScale);
    const scaledTypography = Object.fromEntries(
        Object.entries(typography).map(([key, value]) => [
            key,
            {
                ...value,
                fontSize: Math.round(value.fontSize * fontScaleMultiplier),
                lineHeight: Math.round(value.lineHeight * fontScaleMultiplier),
            },
        ])
    ) as typeof typography;

    return {
        ...baseTheme,
        dark: isDark,
        isDark, // Alias for convenience
        colors: {
            ...themeColors,
            // Semantic colors
            error: semanticColors.error,
            success: semanticColors.success,
            warning: semanticColors.warning,
            like: semanticColors.like,
            repost: semanticColors.repost,
            // Computed colors
            onPrimary: isDark ? '#000000' : '#FFFFFF',
            onSurface: themeColors.textPrimary,
            onError: '#FFFFFF',
            outline: themeColors.border,
            outlineVariant: themeColors.border,
            surfaceVariant: themeColors.surface,
            scrim: 'rgba(0, 0, 0, 0.5)',
            disabled: isDark ? '#444444' : '#CCCCCC',
            onDisabled: isDark ? '#666666' : '#999999',
            placeholder: themeColors.textSecondary,
            text: themeColors.textPrimary,
        },
        ...layout,
        spacing,
        radius,
        typography: scaledTypography,
        fontScale,
        fontScaleMultiplier,
        screenPadding: spacing.xs,
    };
};

// Default themes
export const lightTheme = createTheme('light', false);
export const darkTheme = createTheme('dark', true);

// Re-export helper functions
export {
    getIconInactiveColor,
    getPrimaryColor,
    getErrorColor,
    getSuccessColor,
    getWarningColor
};

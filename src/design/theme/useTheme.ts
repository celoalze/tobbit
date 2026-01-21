// Custom useTheme Hook
// Replaces react-native-paper's useTheme

import { useContext, useMemo } from 'react';
import { ThemeContext } from './ThemeContext';
import {
    lightColors,
    darkColors,
    semanticColors,
} from '../tokens/colors';
import { spacing } from '../tokens/spacing';
import { typography } from '../tokens/typography';
import { radius } from '../tokens/radius';
import type { AppTheme } from './types';

/**
 * Custom useTheme hook - the primary way to access theme values.
 * This is a drop-in replacement for react-native-paper's useTheme.
 */
export function useTheme(): AppTheme {
    const context = useContext(ThemeContext);

    if (!context) {
        // Fallback for usage outside provider (shouldn't happen in practice)
        console.warn('useTheme called outside ThemeProvider, using defaults');
        return createTheme(false);
    }

    return context;
}

/**
 * Creates a complete theme object from tokens.
 */
export function createTheme(isDark: boolean): AppTheme {
    const palette = isDark ? darkColors : lightColors;

    return {
        isDark,
        colors: {
            ...palette,
            // Semantic colors
            error: semanticColors.error,
            success: semanticColors.success,
            warning: semanticColors.warning,
            // Computed on-colors
            onPrimary: '#FFFFFF',
            onSurface: palette.textPrimary,
            onError: '#FFFFFF',
            // Legacy compatibility
            outline: palette.border,
            scrim: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.3)',
            disabled: isDark ? '#444444' : '#e0e0e0',
            onDisabled: isDark ? '#888888' : '#a0a0a0',
        },
        spacing,
        typography,
        radius,
        screenPadding: spacing.xs,
    };
}

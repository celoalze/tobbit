// Theme Types
// Type definitions for the custom theme system

import type { ColorPalette } from '../tokens/colors';
import type { SpacingKey } from '../tokens/spacing';
import type { TypographyVariant, FontWeightKey, FontScale } from '../tokens/typography';
import type { RadiusKey } from '../tokens/radius';

export interface AppTheme {
    // Indicates if dark mode is active
    isDark: boolean;

    // Color tokens (resolved based on mode)
    colors: ColorPalette & {
        // Semantic colors
        error: string;
        success: string;
        warning: string;

        // Computed colors for common use cases
        onPrimary: string;
        onSurface: string;
        onError: string;

        // Legacy compatibility (can be removed later)
        outline: string;
        outlineVariant: string;
        surfaceVariant: string;
        scrim: string;
        disabled: string;
        onDisabled: string;
    };

    // Spacing tokens
    spacing: Record<SpacingKey, number>;

    // Typography presets
    typography: Record<
        TypographyVariant,
        {
            fontSize: number;
            fontWeight: string;
            lineHeight: number;
        }
    >;

    // Font scale
    fontScale: FontScale;
    fontScaleMultiplier: number;

    // Border radius tokens
    radius: Record<RadiusKey, number>;

    // Layout helpers
    screenPadding: number;
}

export type ThemeColors = AppTheme['colors'];

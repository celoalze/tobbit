// Custom useTheme Hook
// Replaces react-native-paper's useTheme

import { useContext } from 'react';
import { ThemeContext } from './ThemeContext';
import { createTheme } from './theme';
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
        return createTheme('light', false);
    }

    return context;
}

// Design Tokens: Colors
// Pure token definitions - NO React or React Native imports allowed

export interface ColorPalette {
    // Core UI colors
    background: string;
    surface: string;
    border: string;

    // Text colors
    textPrimary: string;
    textSecondary: string;

    // Accent/Brand
    primary: string;
}

export interface ThemeDefinition {
    id: string;
    name: string;
    type: 'light' | 'dark';
    colors: ColorPalette;
}

export const lightColors: ColorPalette = {
    primary: '#0866FF',
    background: '#FFFFFF',
    surface: '#f1f1f1',
    border: '#E9E9E7',
    textPrimary: '#000000',
    textSecondary: '#999999',
};

export const grayColors: ColorPalette = {
    primary: '#0866FF',
    background: '#1D1C26',
    surface: '#2C2B3A',
    border: '#2C2B3A',
    textPrimary: '#FFFFFF',
    textSecondary: '#8585A3',
};

export const darkColors: ColorPalette = {
    primary: '#0866FF',
    background: '#0A0A0A',
    surface: '#262626',
    border: '#222222',
    textPrimary: '#FFFFFF',
    textSecondary: '#949494',
};



// Theme Registry - Single Source of Truth
export const themes: Record<string, ThemeDefinition> = {
    light: {
        id: 'light',
        name: 'Light',
        type: 'light',
        colors: lightColors,
    },
    dark: {
        id: 'dark',
        name: 'Dark', // 'True Black'
        type: 'dark',
        colors: darkColors,
    },
    gray: {
        id: 'gray',
        name: 'Dim', // 'Gray'
        type: 'dark',
        colors: grayColors,
    },
};


// Semantic colors (theme-independent)
export const semanticColors = {
    error: '#E74C3C',
    success: '#00AA00',
    warning: '#FFAA00',
    like: '#F91880',
    repost: '#00BA7C',
} as const;

// Helper functions for getting specific colors
export const getErrorColor = (_theme?: any) => semanticColors.error;
export const getSuccessColor = (_theme?: any) => semanticColors.success;
export const getWarningColor = (_theme?: any) => semanticColors.warning;

export const getPrimaryColor = (theme: any) => {
    return theme?.colors?.primary ?? lightColors.primary;
};

export const getIconInactiveColor = (theme: any) => {
    return theme?.colors?.textSecondary ?? lightColors.textSecondary;
};



import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSession } from '@/core/state/session';
import { getStoredThemePreference, saveThemePreference, syncThemePreference, saveLocalPalette, saveLocalFontScale } from '@core/sync/themePreference';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { createTheme, lightTheme, darkTheme } from '@/design/theme';
import { ThemeContext as DesignThemeContext } from '@/design/theme/ThemeContext';
import { themes } from '@/design/tokens/colors';
import { computeFontScaleMultiplier, type FontScale } from '@/design/tokens/typography';


interface ThemeContextType {
  currentPalette: string;
  setPalette: (paletteName: string) => void;
  availablePalettes: Array<{ id: string; name: string; type: 'light' | 'dark'; colors: any }>;
  /**
   * Dark mode preference: 'off' (light), 'on' (dark), 'system' (follow system setting)
   */
  modePreference: 'off' | 'on' | 'system';
  setModePreference: (mode: 'off' | 'on' | 'system') => void;
  /** Effective dark flag based on preference + system scheme */
  isDark: boolean;
  fontScale: FontScale;
  fontScaleMultiplier: number;
  setFontScale: (fontScale: FontScale) => void;
}

// Palettes are now derived from the single source of truth in design/tokens/colors.ts

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const { agent, session } = useSession();
  const colorScheme = useColorScheme();
  const [currentPalette, setCurrentPalette] = useState('light');
  const [modePreference, setModePreferenceState] = useState<'off' | 'on' | 'system'>('system');
  const [fontScale, setFontScaleState] = useState<FontScale>('0');
  const [isInitialized, setIsInitialized] = useState(false);

  // 1. Initial Load: Load from local storage immediately on mount
  useEffect(() => {
    const initTheme = async () => {
      const stored = await getStoredThemePreference();
      if (stored) {
        if (stored.mode) setModePreferenceState(stored.mode);
        // Ensure palette is set if returned
        if (stored.palette) setCurrentPalette(stored.palette);
        if (stored.fontScale) setFontScaleState(stored.fontScale);
      }
      setIsInitialized(true);
    };
    initTheme();
  }, []);

  // 2. Sync Logic: Fetch from network ONLY if we have an agent AND a session
  useEffect(() => {
    // Only attempt sync if we have a valid authenticated session
    if (!agent || !session) return;

    const performSync = async () => {
      // We perform a background sync to check if the remote value is different
      const remoteConfig = await syncThemePreference(agent);
      if (remoteConfig) {
        if (remoteConfig.mode) {
          setModePreferenceState(prev => (prev !== remoteConfig.mode ? remoteConfig.mode : prev));
        }
        // If we decide to sync palette in future, handle it here. 
        // For now syncThemePreference reads palette from local storage anyway for the return object
      }
    };

    performSync();
  }, [agent, session]); // Runs when agent or session changes (login/logout)

  const isDark = modePreference === 'on' ? true : modePreference === 'off' ? false : colorScheme === 'dark';

  const setPalette = (paletteName: string) => {
    if (themes[paletteName]) {
      setCurrentPalette(paletteName);
      // Persist palette choice
      saveLocalPalette(paletteName);
    }
  };

  const setFontScale = (nextFontScale: FontScale) => {
    setFontScaleState(nextFontScale);
    saveLocalFontScale(nextFontScale);
  };

  // Custom setter to handle optimistic updates and persistence
  const setModePreference = (mode: 'off' | 'on' | 'system') => {
    setModePreferenceState(mode);
    if (agent) {
      saveThemePreference(agent, mode, currentPalette);
    } else {
      // Fallback for logged-out users
      import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
        AsyncStorage.setItem('theme_preference_cache', mode).catch(console.warn);
      });
    }
  };


  const availablePalettes = Object.values(themes).map(theme => ({
    id: theme.id,
    name: theme.name,
    type: theme.type,
    colors: theme.colors,
  }));

  // Create theme
  const theme = React.useMemo(() => {
    if (!isInitialized) {
      // Render a default theme or null until we load prefs? 
      // Better to render default (light/system) to avoid flicker if it matches.
      // We'll proceed with current default 'system'
    }

    try {
      const createdTheme = createTheme(currentPalette, isDark, fontScale);

      if (!createdTheme || !createdTheme.colors || !createdTheme.colors.primary) {
        console.warn('Theme created but invalid, using fallback');
        return isDark ? darkTheme : lightTheme;
      }

      return createdTheme;
    } catch (error) {
      console.error('Error creating theme:', error);
      return isDark ? darkTheme : lightTheme;
    }
  }, [currentPalette, isDark, isInitialized, fontScale]);

  // Update System background
  useEffect(() => {
    if (theme && theme.colors && theme.colors.background) {
      SystemUI.setBackgroundColorAsync(theme.colors.background);
    }
  }, [theme?.colors?.background]);

  const contextValue: ThemeContextType = {
    currentPalette,
    setPalette,
    availablePalettes,
    modePreference,
    setModePreference,
    isDark,
    fontScale,
    fontScaleMultiplier: computeFontScaleMultiplier(fontScale),
    setFontScale,
  };

  return (
    <ThemeContext.Provider value={contextValue}>
      <DesignThemeContext.Provider value={theme}>
        {children}
      </DesignThemeContext.Provider>
    </ThemeContext.Provider>
  );
};

export const useThemeContext = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }
  return context;
};

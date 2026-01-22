import { BskyAgent } from "@atproto/api";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_ID } from "@core/config";
import { type FontScale, isFontScale } from "@/design/tokens/typography";

const PREFERENCE_KEY = `app.${APP_ID}.themePreference`;
const LOCAL_STORAGE_KEY = 'theme_preference_cache';
const LOCAL_PALETTE_KEY = 'theme_palette_cache';
const LOCAL_FONT_SCALE_KEY = 'font_scale_cache';

export type ThemeModePreference = "off" | "on" | "system";

export interface StoredThemeConfig {
  mode: ThemeModePreference;
  palette: string | null;
  fontScale?: FontScale | null;
}

/**
 * Loads the theme preference from local storage first.
 * If not found, returns null.
 */
export const getStoredThemePreference = async (): Promise<StoredThemeConfig | null> => {
  try {
    const mode = await AsyncStorage.getItem(LOCAL_STORAGE_KEY) as ThemeModePreference | null;
    const palette = await AsyncStorage.getItem(LOCAL_PALETTE_KEY);
    const fontScaleRaw = await AsyncStorage.getItem(LOCAL_FONT_SCALE_KEY);
    const fontScale = isFontScale(fontScaleRaw) ? fontScaleRaw : null;

    // Return whatever we have stored
    return {
      mode: (mode === 'off' || mode === 'on' || mode === 'system') ? mode : null,
      palette,
      fontScale,
    };
  } catch (error) {
    console.warn('Failed to read theme preference from local storage', error);
    return null;
  }
};

/**
 * Fetches the theme preference from the PDS and updates local cache.
 */
export const syncThemePreference = async (
  agent: BskyAgent,
): Promise<StoredThemeConfig | null> => {
  try {
    const response = await agent.app.bsky.actor.getPreferences();
    const pref: any = response.data.preferences.find(
      (p: any) => p.$type === PREFERENCE_KEY,
    );
    const mode = pref?.mode ?? null;
    // Assuming palette might be stored in a custom way or we just sync mode for now from PDS
    // If PDS supports palette, we'd fetch it here. For now, we only sync mode from PDS standard key.
    // Ideally we would have a custom field for palette.

    // For now, let's keep palette local-only until we know where to store it on Bluesky PDS
    // or if we piggyback on existing fields. 
    // Wait, the user said "sync themes between bluesky and my app". 
    // Bluesky app has 'dim' and 'dark'. 
    // Use 'app.bsky.actor.defs#personalDetailsPref' or similar?
    // Actually, Bluesky stores 'dark' vs 'dim' (true black) likely in local storage or a specific pref.
    // Let's stick to LOCAL persistence for palette for now as requested by user ("store locally").

    if (mode) {
      // Update local cache
      await AsyncStorage.setItem(LOCAL_STORAGE_KEY, mode);
    }

    const palette = await AsyncStorage.getItem(LOCAL_PALETTE_KEY);
    const fontScaleRaw = await AsyncStorage.getItem(LOCAL_FONT_SCALE_KEY);
    const fontScale = isFontScale(fontScaleRaw) ? fontScaleRaw : null;

    if (mode) {
      return { mode, palette, fontScale };
    }
    return null;
  } catch (error) {
    console.error("Failed to sync theme preference:", error);
    return null;
  }
};

// Legacy alias for compatibility
export const loadThemePreference = async (agent: BskyAgent) => {
  const result = await syncThemePreference(agent);
  return result?.mode ?? null;
};

/**
 * Saves the theme preference locally immediately, then syncs to PDS.
 */
export const saveThemePreference = async (
  agent: BskyAgent,
  mode: ThemeModePreference,
  palette?: string
): Promise<void> => {
  try {
    // 1. Save locally immediately (Optimistic update)
    await AsyncStorage.setItem(LOCAL_STORAGE_KEY, mode);
    if (palette) {
      await AsyncStorage.setItem(LOCAL_PALETTE_KEY, palette);
    }

    // 2. Sync to PDS
    await agent.app.bsky.actor.putPreferences({
      preferences: [
        {
          $type: PREFERENCE_KEY,
          mode,
        } as any,
      ],
    });
  } catch (error) {
    console.error("Failed to save theme preference:", error);
  }
};

export const saveLocalPalette = async (palette: string) => {
  try {
    await AsyncStorage.setItem(LOCAL_PALETTE_KEY, palette);
  } catch (e) {
    console.warn('Failed to save palette locally', e);
  }
};

export const saveLocalFontScale = async (fontScale: FontScale) => {
  try {
    await AsyncStorage.setItem(LOCAL_FONT_SCALE_KEY, fontScale);
  } catch (e) {
    console.warn('Failed to save font scale locally', e);
  }
};

import { BskyAgent } from "@atproto/api";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_ID, DEFAULT_PDS, PDS_HOST_SUFFIXES } from "@core/config";
import { type FontScale, isFontScale } from "@/design/tokens/typography";

const PREFERENCE_COLLECTION = `app.${APP_ID}.preferences`;
const PREFERENCE_KEY = `${PREFERENCE_COLLECTION}#themePreference`;
const PREFERENCE_RKEY = 'self';
const BSKY_APP_STATE_PREF = 'app.bsky.actor.defs#bskyAppStatePref';
const THEME_NUX_ID = `${APP_ID}_theme`;
// FUTURE: When running on a custom PDS that accepts custom collections,
// prefer storing theme prefs in the user's repo under PREFERENCE_COLLECTION
// instead of app.bsky.actor preferences.
const LOCAL_STORAGE_KEY = 'theme_preference_cache';
const LOCAL_PALETTE_KEY = 'theme_palette_cache';
const LOCAL_FONT_SCALE_KEY = 'font_scale_cache';

export type ThemeModePreference = "off" | "on" | "system";

export interface StoredThemeConfig {
  mode: ThemeModePreference;
  palette: string | null;
  fontScale?: FontScale | null;
}

type RemoteThemePref = {
  $type: typeof PREFERENCE_KEY;
  mode: ThemeModePreference;
};

type RemoteBskyAppStatePref = {
  $type: typeof BSKY_APP_STATE_PREF;
  activeProgressGuide?: unknown;
  queuedNudges?: string[];
  nuxs?: Array<{
    id: string;
    completed: boolean;
    data?: string;
    expiresAt?: string;
  }>;
};

type RemoteThemeRecord = {
  $type: typeof PREFERENCE_COLLECTION;
  themePreference?: RemoteThemePref;
  updatedAt?: string;
};

const isLikelyHostedPds = (serviceUrl?: string | null) => {
  if (!serviceUrl) return false;
  try {
    const hostname = new URL(serviceUrl).hostname.toLowerCase();
    if (PDS_HOST_SUFFIXES.length > 0) {
      return PDS_HOST_SUFFIXES.some(suffix => hostname.endsWith(suffix));
    }
    if (DEFAULT_PDS) {
      return hostname === new URL(DEFAULT_PDS).hostname.toLowerCase();
    }
    return false;
  } catch {
    return false;
  }
};

const shouldUseRepoPreferences = (agent: BskyAgent) => {
  const serviceUrl =
    (agent as any)?.sessionManager?.pdsUrl?.toString?.() ??
    (agent as any)?.service?.toString?.() ??
    DEFAULT_PDS;
  return !isLikelyHostedPds(serviceUrl);
};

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
      mode: (mode === 'off' || mode === 'on' || mode === 'system') ? mode : "system",
      palette,
      fontScale,
    };
  } catch (error) {
    console.warn('Failed to read theme preference from local storage', error);
    return null;
  }
};

/**
 * Fetches the theme preference from actor preferences and updates local cache.
 */
export const syncThemePreference = async (
  agent: BskyAgent,
): Promise<StoredThemeConfig | null> => {
  try {
    let mode: ThemeModePreference | null = null;

    if (shouldUseRepoPreferences(agent)) {
      try {
        const { data } = await agent.com.atproto.repo.getRecord({
          repo: agent.session?.did || '',
          collection: PREFERENCE_COLLECTION,
          rkey: PREFERENCE_RKEY,
        });
        const record = data?.value as RemoteThemeRecord | undefined;
        mode = record?.themePreference?.mode ?? null;
      } catch (error: any) {
        if (error?.status !== 404) {
          throw error;
        }
      }

      // If no record yet, migrate once from bsky actor prefs
      if (!mode) {
        const response = await agent.app.bsky.actor.getPreferences();
        const prefs = Array.isArray(response.data?.preferences) ? response.data.preferences : [];
        const appState = prefs.find((p: any) => p?.$type === BSKY_APP_STATE_PREF) as RemoteBskyAppStatePref | undefined;
        const nux = appState?.nuxs?.find(n => n.id === THEME_NUX_ID);
        const legacyMode = (nux?.data === 'off' || nux?.data === 'on' || nux?.data === 'system') ? nux.data : null;

        if (legacyMode) {
          await agent.com.atproto.repo.putRecord({
            repo: agent.session?.did || '',
            collection: PREFERENCE_COLLECTION,
            rkey: PREFERENCE_RKEY,
            record: {
              $type: PREFERENCE_COLLECTION,
              themePreference: {
                $type: PREFERENCE_KEY,
                mode: legacyMode,
              },
              updatedAt: new Date().toISOString(),
            },
            validate: false,
          });
          mode = legacyMode;
        }
      }
    } else {
      const response = await agent.app.bsky.actor.getPreferences();
      const prefs = Array.isArray(response.data?.preferences) ? response.data.preferences : [];
      const appState = prefs.find((p: any) => p?.$type === BSKY_APP_STATE_PREF) as RemoteBskyAppStatePref | undefined;
      const nux = appState?.nuxs?.find(n => n.id === THEME_NUX_ID);
      mode = (nux?.data === 'off' || nux?.data === 'on' || nux?.data === 'system') ? nux.data : null;
    }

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
 * Saves the theme preference locally immediately, then syncs to actor preferences.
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

    // 2. Sync to actor preferences (merge, don't overwrite)
    if (shouldUseRepoPreferences(agent)) {
      await agent.com.atproto.repo.putRecord({
        repo: agent.session?.did || '',
        collection: PREFERENCE_COLLECTION,
        rkey: PREFERENCE_RKEY,
        record: {
          $type: PREFERENCE_COLLECTION,
          themePreference: {
            $type: PREFERENCE_KEY,
            mode,
          },
          updatedAt: new Date().toISOString(),
        },
        validate: false,
      });
      return;
    }

    const current = await agent.app.bsky.actor.getPreferences();
    const preferences = Array.isArray(current.data?.preferences)
      ? [...current.data.preferences]
      : [];

    const appStateIndex = preferences.findIndex((p: any) => p?.$type === BSKY_APP_STATE_PREF);
    const existingAppState = (appStateIndex >= 0 ? preferences[appStateIndex] : null) as RemoteBskyAppStatePref | null;
    const nextNuxs = existingAppState?.nuxs ? [...existingAppState.nuxs] : [];
    const nuxIndex = nextNuxs.findIndex(n => n.id === THEME_NUX_ID);
    const nextThemeNux = { id: THEME_NUX_ID, completed: true, data: mode };
    if (nuxIndex >= 0) {
      nextNuxs[nuxIndex] = { ...nextNuxs[nuxIndex], ...nextThemeNux };
    } else {
      nextNuxs.push(nextThemeNux);
    }

    const nextAppState: RemoteBskyAppStatePref = {
      $type: BSKY_APP_STATE_PREF,
      activeProgressGuide: existingAppState?.activeProgressGuide,
      queuedNudges: existingAppState?.queuedNudges,
      nuxs: nextNuxs,
    };

    if (appStateIndex >= 0) {
      preferences[appStateIndex] = nextAppState;
    } else {
      preferences.push(nextAppState);
    }

    await agent.app.bsky.actor.putPreferences({ preferences });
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

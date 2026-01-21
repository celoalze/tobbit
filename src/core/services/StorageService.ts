import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
// Defer loading SecureStore to avoid touching `window` on web/SSR
const SecureStore: any = Platform.OS !== "web" ? require("expo-secure-store") : null;

export const StorageService = {
  // Secure Storage (for sensitive data like tokens)
  secure: {
    setItem: async (key: string, value: string) => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            localStorage.setItem(key, value);
          } catch (e) {
            console.warn(`[StorageService] Failed to set secure item for key "${key}"`, e);
          }
        }
      } else if (SecureStore) {
        await SecureStore.setItemAsync(key, value);
      }
    },
    getItem: async (key: string): Promise<string | null> => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          return localStorage.getItem(key);
        }
        return null;
      } else if (SecureStore) {
        return await SecureStore.getItemAsync(key);
      }
      return null;
    },
    removeItem: async (key: string) => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.removeItem(key);
        }
      } else if (SecureStore) {
        await SecureStore.deleteItemAsync(key);
      }
    }
  },

  // General Storage (for cache, preferences, read state)
  general: {
    setItem: async (key: string, value: string) => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            localStorage.setItem(key, value);
          } catch (e) {
            console.warn(`[StorageService] Failed to set item for key "${key}"`, e);
          }
        }
      } else {
        await AsyncStorage.setItem(key, value);
      }
    },
    getItem: async (key: string): Promise<string | null> => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          return localStorage.getItem(key);
        }
        return null;
      } else {
        return await AsyncStorage.getItem(key);
      }
    },
    removeItem: async (key: string) => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.removeItem(key);
        }
      } else {
        await AsyncStorage.removeItem(key);
      }
    }
  }
};

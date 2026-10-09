import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

function isForeground(): boolean {
  if (Platform.OS === 'web') return typeof document === 'undefined' || document.visibilityState === 'visible';
  return AppState.currentState === 'active';
}

/** Centralizes native lifecycle and browser visibility for background workers. */
export function useAppForeground(): boolean {
  const [active, setActive] = useState(isForeground);
  useEffect(() => {
    const refresh = () => setActive(isForeground());
    refresh();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', refresh);
      return () => document.removeEventListener('visibilitychange', refresh);
    }
    const subscription = AppState.addEventListener('change', refresh);
    return () => subscription.remove();
  }, []);
  return active;
}

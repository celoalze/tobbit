import { useTheme } from '@/design/theme';
import { useEffect, useState } from 'react';

export const useAppTheme = () => {
  const theme = useTheme();
  const [isThemeReady, setIsThemeReady] = useState(false);

  useEffect(() => {
    // Verify theme has all necessary properties
    if (theme &&
      theme.colors &&
      theme.colors.primary &&
      theme.colors.textPrimary &&
      theme.colors.background) {
      setIsThemeReady(true);
    } else {
      setIsThemeReady(false);
    }
  }, [theme]);

  return {
    theme: theme || null,
    isThemeReady: isThemeReady && !!theme,
  };
};

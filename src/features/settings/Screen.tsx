import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppTheme } from '@/design/theme/types';
import { spacing } from '@/design/tokens/spacing';

interface ScreenProps {
  /** Optional content to be rendered inside the settings screen */
  children?: React.ReactNode;
  /** Additional styles for the container */
  style?: object;
}

/**
 * SettingsScreen (Internal)
 * ---------------------------------------------------
 * Internal wrapper for settings content. 
 * Replaced legacy implementation to just provide standard padding.
 * ---------------------------------------------------
 */
export const SettingsScreen: React.FC<ScreenProps> = ({ children, style }) => {
  const theme = useTheme<AppTheme>();

  return (
    <View style={[{ flex: 1, backgroundColor: theme.colors.background, padding: spacing.md }, style]}>
      {children}
    </View>
  );
};

export default SettingsScreen;

import React from 'react';
import { ScrollView, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppTheme } from '@/design/theme/types';

interface ScreenProps {
  /** Optional content to be rendered inside the settings screen */
  children?: React.ReactNode;
  /** Additional styles for the container */
  style?: StyleProp<ViewStyle>;
  /** Additional styles for the content container */
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * SettingsScreen (Internal)
 * ---------------------------------------------------
 * Internal wrapper for settings content. 
 * Replaced legacy implementation to just provide standard padding.
 * ---------------------------------------------------
 */
export const SettingsScreen: React.FC<ScreenProps> = ({ children, style, contentStyle }) => {
  const theme = useTheme();

  return (
    <ScrollView
      style={[{ flex: 1, backgroundColor: theme.colors.background }, style]}
      contentContainerStyle={contentStyle}
    >
      {children}
    </ScrollView>
  );
};

export default SettingsScreen;

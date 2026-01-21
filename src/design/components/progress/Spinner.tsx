import React from 'react';
import { ActivityIndicator } from 'react-native';
import { useTheme } from '@/design/theme';

export const Spinner = () => {
  const theme = useTheme();
  return <ActivityIndicator color={theme.colors.primary} />;
};


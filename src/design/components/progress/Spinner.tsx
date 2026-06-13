import React from 'react';
import { ActivityIndicator, ActivityIndicatorProps } from 'react-native';
import { useTheme } from '@/design/theme';

export const Spinner = (props: ActivityIndicatorProps) => {
  const theme = useTheme();
  return <ActivityIndicator color={theme.colors.primary} {...props} />;
};


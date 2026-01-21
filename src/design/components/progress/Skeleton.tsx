import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '@/design/theme';

export type SkeletonProps = {
  style?: StyleProp<ViewStyle>;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  animationType?: 'pulse' | 'gradient' | 'none';
  shimmerSpeed?: number;
  gradientColors?: [string, string];
  ignoreSkeleton?: boolean;
};

// Simple, dependency-free fallback skeleton placeholder safe for all platforms (including SSR on web).
export default function Skeleton({
  style,
  width,
  height,
  borderRadius,
  animationType = 'none',
  shimmerSpeed = 800,
  gradientColors = ['#e0e0e0', '#c0c0c0'],
  ignoreSkeleton = false,
}: SkeletonProps) {
  const theme = useTheme();

  if (ignoreSkeleton) return null;

  return (
    <View
      style={[
        styles.base,
        { backgroundColor: theme.colors.surface },
        typeof width !== 'undefined' && { width },
        typeof height !== 'undefined' && { height },
        typeof borderRadius !== 'undefined' && { borderRadius },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading content"
    />
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 8,
    overflow: 'hidden',
  },
});

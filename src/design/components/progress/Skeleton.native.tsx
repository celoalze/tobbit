import React, { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { useTheme } from "@/design/theme";

export const Skeleton = ({
  children,
  isLoading = true,
  animationType = "pulse",
  shimmerSpeed = 800,
  gradientColors = ["#e0e0e0", "#c0c0c0"],
  style,
  width = "100%",
  height = 16,
  borderRadius = 8,
  ignoreSkeleton = false,
  ...props
}: any) => {
  const theme = useTheme();

  // Render actual children once loading is complete
  if (!isLoading || ignoreSkeleton) return <>{children}</>;

  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (animationType === "pulse") {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: shimmerSpeed, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.3, duration: shimmerSpeed, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => {
        loop.stop();
      };
    }
  }, [opacity, animationType, shimmerSpeed]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: theme.colors.surface,
          opacity,
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading content"
      {...props}
    />
  );
};

export default Skeleton;

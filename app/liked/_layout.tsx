import React from "react";
import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { View, StyleSheet } from "react-native";
import { useAppTheme } from "@/core/hooks/useAppTheme";

export default function LikedLayout() {
  const { t } = useTranslation();
  const { theme } = useAppTheme();

  return (
    <Stack screenOptions={{
      headerStyle: {
        backgroundColor: theme.colors.background,
      },
      headerTintColor: theme.colors.onBackground,
      headerTitleStyle: {
        fontWeight: 'bold',
      },
      headerShadowVisible: false,
    }}>
      <Stack.Screen
        name="index"
        options={{
          title: t('liked.title'),
          headerShown: false,
        }}
      />
    </Stack>
  );
}

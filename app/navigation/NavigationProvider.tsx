import React from "react";
import { useColorScheme } from "react-native";
import { Slot } from "expo-router";

/**
 * Centralized NavigationProvider to wrap the whole application and apply theme-aware NavigationContainer.
 * Expo Router already mounts its own NavigationContainer, so we only need to render the Slot.
 */
export const NavigationProvider: React.FC = () => {
  // Trigger re-render on system theme change
  useColorScheme();

  return <Slot />;
};

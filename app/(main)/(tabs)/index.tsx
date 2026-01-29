import React from 'react';
import { useFocusEffect, useRouter } from "expo-router";

/**
 * Tabs index redirects to /inbox to avoid duplicate inbox pages
 */
export default function TabsIndexRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace("/(main)/(tabs)/inbox");
    }, [router])
  );

  return null;
}

import React from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

export default function InboxProfileRedirect() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      if (!handle) {
        router.replace('/inbox');
        return;
      }

      router.replace(`/profile/${handle}`);
    }, [handle, router])
  );

  return null;
}

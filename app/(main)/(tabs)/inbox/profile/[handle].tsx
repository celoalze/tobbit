import React from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { getProfilePath } from '@/core/config';

export default function InboxProfileRedirect() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      if (!handle) {
        router.replace('/inbox');
        return;
      }

      router.replace(getProfilePath(handle) as any);
    }, [handle, router])
  );

  return null;
}

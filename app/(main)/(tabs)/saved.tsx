import React from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export default function SavedRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace('/you/saved');
    }, [router])
  );

  return null;
}

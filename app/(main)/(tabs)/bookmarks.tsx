import React from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export default function BookmarksRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace('/you/bookmarks');
    }, [router])
  );

  return null;
}

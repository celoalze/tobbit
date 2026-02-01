import React from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export default function ListsRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace('/you/lists');
    }, [router])
  );

  return null;
}

import React from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export default function ListsCreateRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace('/you/lists/create');
    }, [router])
  );

  return null;
}

import React from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export default function MoreRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace('/you');
    }, [router])
  );

  return null;
}

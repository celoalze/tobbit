import React from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

export default function MoreListsCreateRedirect() {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      router.replace('/lists/create');
    }, [router])
  );

  return null;
}

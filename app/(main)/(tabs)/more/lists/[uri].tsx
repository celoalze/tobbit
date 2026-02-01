import React from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

export default function MoreListsDetailsRedirect() {
  const { uri } = useLocalSearchParams<{ uri: string }>();
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      if (!uri) {
        router.replace('/you/lists');
        return;
      }

      router.replace(`/you/lists/${uri}`);
    }, [router, uri])
  );

  return null;
}

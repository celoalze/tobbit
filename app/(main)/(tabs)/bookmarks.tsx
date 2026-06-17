import React from 'react';
import { BookmarksScreen } from '@/features/bookmarks/screens/BookmarksScreen';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function BookmarksRoute() {
  const layoutMode = useLayoutMode();
  if (layoutMode !== 'mobile') {
    return null;
  }
  return <BookmarksScreen />;
}

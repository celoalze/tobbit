import React from 'react';
import { SearchScreen } from '@/features/search';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function SearchRoute() {
  const layoutMode = useLayoutMode();
  if (layoutMode !== 'mobile') {
    return null;
  }
  return <SearchScreen />;
}

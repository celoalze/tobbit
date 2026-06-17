import React from 'react';
import { ListsScreen } from '@/features/lists/screens/ListsScreen';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function ListsRoute() {
  const layoutMode = useLayoutMode();
  if (layoutMode !== 'mobile') {
    return null;
  }
  return <ListsScreen />;
}

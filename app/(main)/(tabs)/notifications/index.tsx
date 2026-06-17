import React from 'react';
import { NotificationsScreen } from '@/features/notifications';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function NotificationsRoute() {
  const layoutMode = useLayoutMode();
  if (layoutMode !== 'mobile') {
    return null;
  }
  return <NotificationsScreen />;
}

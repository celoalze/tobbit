import React from 'react';
import { SettingsScreen } from '@/features/settings/screens/SettingsScreen';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function SettingsTab() {
  const layoutMode = useLayoutMode();
  if (layoutMode !== 'mobile') {
    return null;
  }
  return <SettingsScreen />;
}

import React from 'react';
import { LikedScreen } from '@/features/liked';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function LikedRoute() {
  const layoutMode = useLayoutMode();
  if (layoutMode !== 'mobile') {
    return null;
  }
  return <LikedScreen />;
}

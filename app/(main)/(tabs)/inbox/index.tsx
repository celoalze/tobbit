import React from 'react';
import { InboxScreen } from '@/features/inbox';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

interface InboxRouteProps {
    embedded?: boolean;
}

export default function InboxRoute({ embedded = false }: InboxRouteProps) {
    const layoutMode = useLayoutMode();
    if (layoutMode !== 'mobile') {
        return null;
    }
    return <InboxScreen embedded={embedded} />;
}

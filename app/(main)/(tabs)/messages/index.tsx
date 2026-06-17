import React from 'react';
import { MessagesScreen } from '@/features/messages/screens/MessagesScreen';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

interface MessagesRouteProps {
    embedded?: boolean;
}

export default function MessagesRoute({ embedded = false }: MessagesRouteProps) {
    const layoutMode = useLayoutMode();
    if (layoutMode !== 'mobile') {
        return null;
    }
    return <MessagesScreen embedded={embedded} />;
}

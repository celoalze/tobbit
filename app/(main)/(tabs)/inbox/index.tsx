import React from 'react';
import { InboxScreen } from '@/features/inbox';

interface InboxRouteProps {
    embedded?: boolean;
}

export default function InboxRoute({ embedded = false }: InboxRouteProps) {
    return <InboxScreen embedded={embedded} />;
}

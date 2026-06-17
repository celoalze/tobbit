import React from 'react';
import { MessagesScreen } from '@/features/messages/screens/MessagesScreen';

interface MessagesRouteProps {
    embedded?: boolean;
}

export default function MessagesRoute({ embedded = false }: MessagesRouteProps) {
    return <MessagesScreen embedded={embedded} />;
}

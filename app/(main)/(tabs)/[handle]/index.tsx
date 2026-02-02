import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import ProfilePage from '../profile/[actor]/index';

/**
 * Route Alias: /@[handle]
 * 
 * Provides a cleaner URL format (e.g., /@washingtonpost.com)
 * while keeping /profile/ routes for DID and legacy links.
 */
export default function ProfileAlias() {
    const { handle } = useLocalSearchParams<{ handle: string }>();
    const resolvedHandle = React.useMemo(() => {
        if (!handle) return null;
        return Array.isArray(handle) ? handle[0] : handle;
    }, [handle]);

    if (!resolvedHandle) {
        return null;
    }

    const cleanedHandle = resolvedHandle.startsWith('@') ? resolvedHandle.slice(1) : resolvedHandle;
    return <ProfilePage actorOverride={cleanedHandle} />;
}

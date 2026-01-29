import React from 'react';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';

/**
 * Route Alias: /@[handle] -> /profile/[handle]
 * 
 * This provides a cleaner URL format (e.g., /@washingtonpost.com)
 * while keeping the existing /profile/ routes intact.
 * 
 * The @ symbol is stripped from the param name by Expo Router,
 * so we just redirect to the existing profile route.
 */
export default function ProfileAlias() {
    const { handle } = useLocalSearchParams<{ handle: string }>();
    const router = useRouter();

    useFocusEffect(
        React.useCallback(() => {
            if (!handle) {
                router.replace('/inbox');
                return;
            }

            router.replace(`/profile/${handle}`);
        }, [handle, router])
    );

    return null;
}

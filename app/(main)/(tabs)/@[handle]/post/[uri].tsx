import React from 'react';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';

/**
 * Route Alias: /@[handle]/post/[uri] -> /profile/[handle]/post/[uri]
 *
 * This provides a cleaner URL format for posts
 * while keeping the existing /profile/ routes intact.
 */
export default function PostAlias() {
    const { handle, uri } = useLocalSearchParams<{ handle: string; uri: string }>();
    const router = useRouter();

    useFocusEffect(
        React.useCallback(() => {
            if (!handle || !uri) {
                router.replace('/inbox');
                return;
            }

            router.replace(`/profile/${handle}/post/${uri}`);
        }, [handle, uri, router])
    );

    return null;
}

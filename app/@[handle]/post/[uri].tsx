import { Redirect, useLocalSearchParams } from 'expo-router';

/**
 * Route Alias: /@[handle]/post/[uri] -> /profile/[handle]/post/[uri]
 * 
 * This provides a cleaner URL format for posts
 * while keeping the existing /profile/ routes intact.
 */
export default function PostAlias() {
    const { handle, uri } = useLocalSearchParams<{ handle: string; uri: string }>();

    if (!handle || !uri) {
        return <Redirect href="/inbox" />;
    }

    return <Redirect href={`/profile/${handle}/post/${uri}`} />;
}

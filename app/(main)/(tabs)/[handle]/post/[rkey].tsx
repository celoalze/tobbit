import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import ProfilePostPage from '../../profile/[actor]/post/[rkey]';
import { extractPostId } from '@/core/config';

/**
 * Route: /@handle/post/[rkey]
 * Renders the profile post page directly using the handle.
 */
export default function PostAlias() {
    const { handle, rkey } = useLocalSearchParams<{ handle: string; rkey: string }>();
    if (!handle || !rkey) return null;
    const rawHandle = Array.isArray(handle) ? handle[0] : handle;
    const cleanedHandle = rawHandle.startsWith('@') ? rawHandle.slice(1) : rawHandle;
    const rawRkey = Array.isArray(rkey) ? rkey[0] : rkey;
    let decodedRkey = rawRkey;
    try {
        decodedRkey = decodeURIComponent(rawRkey);
    } catch {
        decodedRkey = rawRkey;
    }
    const finalRkey = decodedRkey.startsWith('at://') ? extractPostId(decodedRkey) : decodedRkey;
    return <ProfilePostPage actorOverride={cleanedHandle} rkeyOverride={finalRkey} />;
}

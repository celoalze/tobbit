import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/design/theme';
import { PostScreen } from '@/features/post/PostScreen';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';
import { AppBskyFeedDefs, AppBskyFeedPost } from '@atproto/api';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/design/components/progress';
import { AppText } from '@/design/components/typography/AppText';

export default function ProfilePostPage() {
    const { actor, rkey } = useLocalSearchParams<{ actor: string; rkey: string }>();
    const theme = useTheme();
    const { api } = useSession();
    const { t } = useTranslation();

    console.log('[ProfilePostPage] Mounted with:', { actor, rkey });

    // Resolve actor to DID to construct the AT URI
    const { data: profile, isLoading: isLoadingProfile } = useQuery({
        queryKey: ['profile', actor],
        queryFn: async () => {
            if (!actor || !api) return null;
            console.log('[ProfilePostPage] Fetching profile for actor:', actor);
            const { data } = await api.getProfile({ actor });
            return data;
        },
        enabled: !!actor && !!api,
        placeholderData: () => queryClient.getQueryData(['profile', actor]) as AppBskyFeedDefs.ProfileView | undefined,
        keepPreviousData: true,
        onSuccess: (data) => upsertProfileCache(data),
    });

    // Construct AT URI from resolved DID and rkey
    const uri = profile?.did ? `at://${profile.did}/app.bsky.feed.post/${rkey}` : null;

    // Try to use cached post while profile resolves.
    const cachedPost = queryClient.getQueryData(['post', uri ?? '']) as AppBskyFeedDefs.PostView | undefined;

    console.log('[ProfilePostPage] State:', {
        actor,
        rkey,
        profileDid: profile?.did,
        uri,
        isLoadingProfile,
        hasApi: !!api
    });

    const record = null as AppBskyFeedPost.Record | undefined;
    const cleanText = record?.text?.trim();

    let titlePrefix = cleanText || t('post.singlePost', 'Post');
    // Truncate removed as per SEO request to keep full title
    // if (titlePrefix.length > 50) {
    //     titlePrefix = `${titlePrefix.substring(0, 50)}...`;
    // }

    const seoTitle = `${titlePrefix} - ${APP_NAME}`;
    const seoDescription = cleanText || t('post.seoDescription', `View a post on ${APP_NAME}.`);

    if (!actor || !rkey) {
        return (
            <View style={{
                flex: 1,
                backgroundColor: theme.colors.background,
                justifyContent: 'center',
                alignItems: 'center'
            }}>
                <AppText style={{ color: theme.colors.error }}>Missing actor or rkey</AppText>
            </View>
        );
    }

    // Show loading while profile resolves to get DID
    if (isLoadingProfile || !uri) {
        return (
            <View style={{
                flex: 1,
                backgroundColor: theme.colors.background,
                justifyContent: 'center',
                alignItems: 'center'
            }}>
                {!cachedPost ? (
                    <>
                        <Spinner />
                        <AppText style={{ color: theme.colors.textSecondary, marginTop: 16 }}>
                            Loading post...
                        </AppText>
                    </>
                ) : (
                    <PostScreen uri={uri ?? `at://unknown/app.bsky.feed.post/${rkey}`} initialPost={cachedPost} />
                )}
            </View>
        );
    }

    return (
        <>
            <SeoHead title={seoTitle} description={seoDescription} />
            <PostScreen uri={uri} initialPost={cachedPost} />
        </>
    );
}

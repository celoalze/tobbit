import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AppBskyActorDefs } from '@atproto/api';
import { useSession } from '@/core/state/session';
import { useTheme } from '@/design/theme';
import { List } from '@/design/components/lists/Lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { spacing } from '@/design/tokens/spacing';
import { useRouter } from 'expo-router';
import { formatNumber } from '@/core/utils/format';
import { getProfilesBatched } from '@/core/utils/getProfilesBatched';
import { getProfilePath } from '@/core/config';

interface SimilarProfilesProps {
    did: string;
}

export const SimilarProfiles: React.FC<SimilarProfilesProps> = ({ did }) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const { api, agent, session } = useSession();
    const [pendingDid, setPendingDid] = React.useState<string | null>(null);
    const [profilesState, setProfilesState] = React.useState<(AppBskyActorDefs.ProfileView & { followersCount?: number })[]>([]);

    const { data, isLoading } = useQuery({
        queryKey: ['similar-profiles', did],
        enabled: !!did && (!!api || !!agent),
        queryFn: async () => {
            const client = agent ?? api;
            if (!client) return { suggestions: [] as AppBskyActorDefs.ProfileView[] };
            const res = await client.app.bsky.graph.getSuggestedFollowsByActor({ actor: did });
            const suggestions = res.data.suggestions || [];
            const filtered = suggestions.filter(profile => profile.did !== session?.did);
            return { suggestions: filtered };
        },
        staleTime: 1000 * 60 * 5,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    const profiles = profilesState.length ? profilesState : ((data?.suggestions ?? []) as (AppBskyActorDefs.ProfileView & { followersCount?: number })[]);
    const canFollow = !!agent;
    const requiresLogin = !agent;

    const followMutation = useMutation({
        mutationFn: async ({ targetDid, follow, followUri }: { targetDid: string; follow: boolean; followUri?: string }) => {
            if (!agent) throw new Error('Usuário não autenticado');
            if (follow) return await agent.follow(targetDid);
            if (!followUri) throw new Error('Follow URI ausente');
            return await agent.deleteFollow(followUri);
        },
        onSuccess: (result, { targetDid, follow }) => {
            const followUriString: string | undefined = follow ? (result as any)?.uri : undefined;
            if (!profilesState.length) return;
            setProfilesState((prev) =>
                prev.map((p) =>
                    p.did === targetDid
                        ? { ...p, viewer: { ...p.viewer, following: followUriString } }
                        : p
                )
            );
        },
        onError: (error) => {
            console.error('Erro no follow/unfollow:', error);
        },
        onSettled: () => setPendingDid(null),
    });

    const handleFollowToggle = (profile: AppBskyActorDefs.ProfileView) => {
        if (!canFollow || pendingDid) return;
        const isFollowing = !!profile.viewer?.following;
        setPendingDid(profile.did);
        followMutation.mutate({
            targetDid: profile.did,
            follow: !isFollowing,
            followUri: profile.viewer?.following as string | undefined,
        });
    };

    React.useEffect(() => {
        if (!data?.suggestions) return;
        setProfilesState(data.suggestions);
    }, [data?.suggestions]);

    React.useEffect(() => {
        if (!profilesState.length) return;
        const missing = profilesState
            .filter((p) => typeof p.followersCount !== 'number')
            .map((p) => p.did);
        if (!missing.length) return;

        const client = agent ?? api;
        if (!client) return;

        let cancelled = false;
        (async () => {
            try {
                const profilesByDid = await getProfilesBatched(client as any, missing, { priority: 'low' });
                if (cancelled) return;
                setProfilesState((prev) =>
                    prev.map((p) => profilesByDid[p.did] ? { ...p, followersCount: profilesByDid[p.did].followersCount } : p)
                );
            } catch (error) {
                console.error('Erro ao buscar followersCount:', error);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [profilesState, agent, api]);

    if (isLoading) {
        return (
            <View style={{ paddingVertical: spacing.lg, alignItems: 'center' }}>
                <ActivityIndicator />
            </View>
        );
    }

    if (requiresLogin) {
        return (
            <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, alignItems: 'center' }}>
                <AppText variant="body" color={theme.colors.textSecondary}>
                    {t('profile.similarProfilesLoginRequired')}
                </AppText>
            </View>
        );
    }

    if (!profiles.length) {
        return (
            <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, alignItems: 'center' }}>
                <AppText variant="body" color={theme.colors.textSecondary}>
                    {t('profile.noSimilarProfiles')}
                </AppText>
            </View>
        );
    }

    return (
        <View>
            {profiles.map((profileItem) => {
                const isFollowing = !!profileItem.viewer?.following;
                return (
                    <List.Item
                        key={profileItem.did}
                        title={profileItem.displayName || profileItem.handle}
                        description={`${formatNumber(profileItem.followersCount || 0)} ${t('profile.followers')}`}
                        left={<List.Avatar src={profileItem.avatar} name={profileItem.displayName || profileItem.handle} size={40} />}
                        right={(
                            <Button
                                variant={isFollowing ? 'secondary' : 'primary'}
                                size="sm"
                                label={isFollowing ? t('common.following') : t('common.follow')}
                                onPress={() => handleFollowToggle(profileItem)}
                                loading={pendingDid === profileItem.did && followMutation.isPending}
                                disabled={!canFollow || (pendingDid === profileItem.did && followMutation.isPending)}
                                textColor="#FFFFFF"
                                style={{ minWidth: 90, borderRadius: 20 }}
                            />
                        )}
                        onPress={() => router.push(getProfilePath(profileItem.handle) as any)}
                        style={{ backgroundColor: 'transparent' }}
                        align="center"
                    />
                );
            })}
        </View>
    );
};

export default SimilarProfiles;

import React, { useState, useMemo } from 'react';
import { View, Platform, useWindowDimensions, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppBskyActorDefs } from '@atproto/api';

import { useSession } from '@/core/state/session';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { Row, Stack } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { layout } from '@/design/tokens/layout';

interface FollowBarProps {
    profile: AppBskyActorDefs.ProfileViewDetailed;
}

export const FollowBar: React.FC<FollowBarProps> = ({ profile }) => {
    const { width } = useWindowDimensions();
    const theme = useTheme();
    const { t } = useTranslation();
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    const [isFollowingLocally, setIsFollowingLocally] = useState<boolean>(false);

    const isDesktop = Platform.OS === 'web' && width >= 768;
    const isCurrentUser = session?.did === profile.did;
    const isFollowing = !!profile.viewer?.following || isFollowingLocally;

    // Follow Mutation (copied/adapted from ProfileList logic)
    const followMutation = useMutation({
        mutationFn: async ({ did }: { did: string }) => {
            if (!agent) throw new Error('Usuário não autenticado');
            return await agent.follow(did);
        },
        onSuccess: (result) => {
            // Invalidate queries to refresh profile state elsewhere if needed
            queryClient.invalidateQueries({ queryKey: ['profile', profile.did] });
            // Optimistic update local state to hide bar immediately if desired, 
            // but the main logic uses 'isFollowing' derived from profile prop + local state
            setIsFollowingLocally(true);
        },
        onError: (error) => {
            console.error('🔴 Erro no follow:', error);
        },
    });

    const handleFollow = () => {
        followMutation.mutate({ did: profile.did });
    };

    // Do not render if:
    // 1. It's the current user
    // 2. Already following (server state or local optimistic state)
    if (isCurrentUser || isFollowing) {
        return null;
    }

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.background,
                    borderTopColor: theme.colors.border,
                },
                isDesktop ? styles.containerDesktop : styles.containerMobile,
            ]}
        >
            <View style={[styles.contentWrapper, isDesktop ? styles.contentDesktop : styles.contentMobile]}>
                <AppText variant="body" style={styles.text}>
                    {t('profile.followCallToAction', 'Siga {{name}} para não perder nenhuma das atualizações!', { name: profile.displayName || profile.handle })}
                </AppText>

                <Button
                    variant="primary"
                    label={t('common.follow', 'Seguir')}
                    onPress={handleFollow}
                    loading={followMutation.isPending}
                    disabled={followMutation.isPending}
                    style={isDesktop ? styles.buttonDesktop : styles.buttonMobile}
                    contentStyle={{ height: 44 }}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.xs,
        borderTopWidth: 1,
        zIndex: 100,
    },
    containerMobile: {
        paddingBottom: Platform.OS === 'ios' ? 34 : spacing.md, // Safe area for iOS
    },
    containerDesktop: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    contentWrapper: {
        width: '100%',
        maxWidth: 700, // Limit width on desktop
    },
    contentMobile: {
        flexDirection: 'column',
        gap: spacing.sm,
    },
    contentDesktop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
        gap: spacing.md,
    },
    text: {
        textAlign: 'left',
    },
    buttonMobile: {
        width: '100%',
        borderRadius: 24,
    },
    buttonDesktop: {
        minWidth: 120,
        borderRadius: 24,
    },
});

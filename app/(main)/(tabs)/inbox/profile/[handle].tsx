import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from '@/design/components/lists';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { ProfileDetailsPanel } from '@/features/profile/screens/ProfileDetailsPanel';
import { Spinner } from '@/design/components/progress';
import { AppBskyActorDefs } from '@atproto/api';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { useTranslation } from 'react-i18next';

export default function ProfilePage() {
    // In this route, the parameter is named 'handle' but it functions as the actor identifier
    const { handle } = useLocalSearchParams<{ handle: string }>();
    const theme = useTheme();
    const { api } = useSession();
    const { t } = useTranslation();
    const layoutMode = useLayoutMode();

    // State to control details panel visibility
    const [showDetailsPanel, setShowDetailsPanel] = React.useState(false);

    // Fetch profile data
    const {
        data: profile,
        isLoading: profileIsLoading,
        error: profileError,
    } = useQuery({
        queryKey: ["profile", handle],
        queryFn: async () => {
            if (!handle || !api) return null;
            const { data } = await api.getProfile({ actor: handle });
            return data as AppBskyActorDefs.ProfileViewDetailed;
        },
        enabled: !!handle && !!api,
        enabled: !!handle && !!api,
    });

    const seoTitle = profile?.displayName ? `${profile.displayName} (@${profile.handle}) - ${APP_NAME}` : `@${handle} - ${APP_NAME}`;
    const seoDescription = profile?.description || t('profile.seoDescription', { actor: handle, defaultValue: `View profile of @${handle} on ${APP_NAME}.` });

    const handleOpenDetails = () => {
        setShowDetailsPanel(true);
    };

    const handleCloseDetails = () => {
        setShowDetailsPanel(false);
    };

    if (profileIsLoading) {
        return (
            <Stack flex={1} justify="center" align="center" style={{ backgroundColor: theme.colors.background }}>
                <Spinner />
            </Stack>
        );
    }

    if (profileError || !profile) {
        return (
            <Stack flex={1} justify="center" align="center" style={{ backgroundColor: theme.colors.background }}>
                {/* TODO: Add error component */}
            </Stack>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <SeoHead title={seoTitle} description={seoDescription} />

            {/* Main Profile Content - flex: 1 to take remaining space */}
            <View style={styles.profileContainer}>
                <ProfileScreen
                    actor={handle!}
                    profile={profile}
                    profileIsLoading={profileIsLoading}
                    onOpenDetails={handleOpenDetails}
                />
            </View>

            {/* Details Panel - appears on right, pushes content on desktop */}
            {profile && (
                <ProfileDetailsPanel
                    profile={profile}
                    isVisible={showDetailsPanel}
                    onClose={handleCloseDetails}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        flexDirection: 'row',
        height: '100%',
    },
    profileContainer: {
        flex: 1,
        minWidth: 0, // Allow shrinking
    },
});

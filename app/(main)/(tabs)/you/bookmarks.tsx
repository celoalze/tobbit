import React from "react";
import { View } from "react-native";
import { Header } from "@/design/components/header";
import { useSession } from "@/core/state/session";
import { Spinner } from "@/design/components/progress";
import { ProfileFeed } from "@/features/profile/components/ProfileFeed";
import { useAppTheme } from "@/core/hooks/useAppTheme";
import { Screen } from '@/design/components/navigation';

import { useLayout } from '@/core/contexts/LayoutContext';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

export default function BookmarksScreen() {
    const { session } = useSession();
    const { theme } = useAppTheme();
    const { setActiveSection } = useLayout();
    const router = useRouter();

    useFocusEffect(
        useCallback(() => {
            setActiveSection('bookmarks');
        }, [setActiveSection])
    );

    if (!session) {
        return (
            <Screen style={{ justifyContent: "center", alignItems: "center" }}>
                <Spinner />
            </Screen>
        );
    }

    return (
        <Screen noPadding>
            <ProfileFeed
                type="bookmarks"
                variant="row"
                ListHeaderComponent={
                    <Header
                        titleKey="bookmarks.title"
                        showBackButton
                        onBackPress={() => router.replace('/you')}
                    />
                }
                contentContainerStyle={{ paddingBottom: 20 }}
            />
        </Screen>
    );
}

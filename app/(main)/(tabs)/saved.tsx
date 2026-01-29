import React from "react";
import { View } from "react-native";
import { Header } from "@/design/components/header";
import { useSession } from "@/core/state/session";
import { Spinner } from "@/design/components/progress";
import { ProfileFeed } from "@/features/profile/components/ProfileFeed";
import { useAppTheme } from "@/core/hooks/useAppTheme";
import { Screen } from '@/design/components/navigation';

import { useLayout } from '@/core/contexts/LayoutContext';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

export default function SavedScreen() {
    const { session } = useSession();
    const { theme } = useAppTheme();
    const { setActiveSection } = useLayout();

    useFocusEffect(
        useCallback(() => {
            setActiveSection('saved');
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
                type="saved"
                variant="row"
                ListHeaderComponent={<Header titleKey="saved.title" showBackButton />}
                contentContainerStyle={{ paddingBottom: 20 }}
            />
        </Screen>
    );
}

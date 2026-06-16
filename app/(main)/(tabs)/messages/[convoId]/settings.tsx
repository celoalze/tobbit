import React, { useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { useLocalSearchParams, useFocusEffect, useRouter } from 'expo-router';

import { Screen } from '@/design/components';
import { useTheme } from '@/design/theme';
import { useLayout } from '@/core/contexts/LayoutContext';
import { GroupSettings } from '@/features/messages/components/GroupSettings';
import { ChatRoom } from '@/features/messages/components/ChatRoom';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';

export default function GroupSettingsPage() {
    const { convoId: rawConvoId } = useLocalSearchParams<{ convoId: string }>();
    const theme = useTheme();
    const router = useRouter();
    const { setActiveSection } = useLayout();
    const layoutMode = useLayoutMode();

    const convoId = Array.isArray(rawConvoId) ? rawConvoId[0] : rawConvoId;

    useFocusEffect(
        useCallback(() => {
            setActiveSection('messages');
        }, [setActiveSection])
    );

    const isDesktop = layoutMode === 'desktop';

    if (isDesktop && convoId) {
        return (
            <View style={[styles.desktopContainer, { backgroundColor: theme.colors.background }]}>
                {/* Column 2: Chat Room Content */}
                <View style={[styles.chatColumn, { borderRightColor: theme.colors.border }]}>
                    <ChatRoom convoId={convoId} />
                </View>

                {/* Column 3: Settings Panel */}
                <View style={styles.settingsColumn}>
                    <GroupSettings convoId={convoId} onBackPress={() => router.push(`/messages/${convoId}` as any)} />
                </View>
            </View>
        );
    }

    return (
        <Screen noPadding style={{ flex: 1, backgroundColor: theme.colors.background }}>
            {convoId ? (
                <GroupSettings convoId={convoId} />
            ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    desktopContainer: {
        flex: 1,
        flexDirection: 'row',
        height: '100%',
    },
    chatColumn: {
        flex: 1,
        borderRightWidth: 1,
    },
    settingsColumn: {
        width: 380,
    },
});

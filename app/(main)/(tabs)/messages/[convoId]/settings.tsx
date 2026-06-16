import React, { useCallback } from 'react';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';

import { Screen } from '@/design/components';
import { useTheme } from '@/design/theme';
import { useLayout } from '@/core/contexts/LayoutContext';
import { GroupSettings } from '@/features/messages/components/GroupSettings';

export default function GroupSettingsPage() {
    const { convoId: rawConvoId } = useLocalSearchParams<{ convoId: string }>();
    const theme = useTheme();
    const { setActiveSection } = useLayout();

    const convoId = Array.isArray(rawConvoId) ? rawConvoId[0] : rawConvoId;

    useFocusEffect(
        useCallback(() => {
            setActiveSection('messages');
        }, [setActiveSection])
    );

    return (
        <Screen noPadding style={{ flex: 1, backgroundColor: theme.colors.background }}>
            {convoId ? (
                <GroupSettings convoId={convoId} />
            ) : null}
        </Screen>
    );
}

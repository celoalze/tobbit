import React, { useState, useCallback } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from 'expo-router';

import { Screen, Header, Icon } from '@/design/components';
import { useTheme } from '@/design/theme';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@/core/config';
import { useLayout } from '@/core/contexts/LayoutContext';
import { ConvoList } from '@/features/messages/components/ConvoList';
import { NewChatDialog } from '@/features/messages/components/NewChatDialog';

interface MessagesScreenProps {
    embedded?: boolean;
}

export default function MessagesScreen({ embedded = false }: MessagesScreenProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { setActiveSection } = useLayout();
    const [dialogVisible, setDialogVisible] = useState(false);

    useFocusEffect(
        useCallback(() => {
            setActiveSection('messages');
        }, [setActiveSection])
    );

    const screenContent = (
        <>
            <SeoHead
                title={`${t('navigation.messages') || 'Messages'} - ${APP_NAME}`}
                description="Your direct messages and conversations."
            />
            
            <Header
                title={t('navigation.messages') || 'Messages'}
                variant="large"
                rightContent={
                    <TouchableOpacity
                        onPress={() => setDialogVisible(true)}
                        style={{
                            padding: theme.spacing.sm,
                            cursor: 'pointer' as any,
                        }}
                        accessibilityLabel={t('navigation.create') || 'New Message'}
                        accessibilityRole="button"
                    >
                        {/* We use 'mail-add' or 'plus' for creating new messages. 
                            Let's use 'mail-add' to align with messaging feature! */}
                        <Icon name="mail-add" size={24} color={theme.colors.textPrimary} style={{ pointerEvents: 'none' } as any} />
                    </TouchableOpacity>
                }
            />

            <View style={{ flex: 1 }}>
                <ConvoList />
            </View>

            <NewChatDialog
                visible={dialogVisible}
                onDismiss={() => setDialogVisible(false)}
            />
        </>
    );

    if (embedded) {
        return (
            <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
                {screenContent}
            </View>
        );
    }

    return (
        <Screen noPadding safeAreaEdges={['left', 'right', 'top']}>
            {screenContent}
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
});

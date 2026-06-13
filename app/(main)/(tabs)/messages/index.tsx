import React, { useState, useCallback, useMemo } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useRouter } from 'expo-router';

import { Screen, Header, Icon, Chips } from '@/design/components';
import { useTheme } from '@/design/theme';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@/core/config';
import { useLayout } from '@/core/contexts/LayoutContext';
import { ConvoList } from '@/features/messages/components/ConvoList';
import { NewChatDialog } from '@/features/messages/components/NewChatDialog';
import { useUnreadCountsQuery } from '@/features/messages/hooks/useConversations';

interface MessagesScreenProps {
    embedded?: boolean;
}

export default function MessagesScreen({ embedded = false }: MessagesScreenProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { setActiveSection } = useLayout();
    const [dialogVisible, setDialogVisible] = useState(false);
    const router = useRouter();

    const [selectedFilter, setSelectedFilter] = useState<'inbox' | 'requests'>('inbox');
    const [searchQuery, setSearchQuery] = useState('');

    const { data: unreadCounts } = useUnreadCountsQuery();
    const unreadRequestCount = unreadCounts?.unreadRequestConvos ?? 0;

    const filterItems = useMemo(() => [
        { id: 'inbox', label: t('messages.inboxFilter') || 'Caixa de entrada' },
        { 
            id: 'requests', 
            label: unreadRequestCount > 0 
                ? `${t('messages.requestsFilter') || 'Pedidos'} (${unreadRequestCount})` 
                : t('messages.requestsFilter') || 'Pedidos' 
        },
    ], [t, unreadRequestCount]);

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
                searchInput={{
                    placeholder: t('common.search') || 'Search',
                    value: searchQuery,
                    onChangeText: setSearchQuery,
                }}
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

            <View style={{ backgroundColor: theme.colors.background }}>
                <Chips
                    items={filterItems}
                    selectedId={selectedFilter}
                    onSelect={(id) => setSelectedFilter(id as 'inbox' | 'requests')}
                />
            </View>

            <View style={{ flex: 1 }}>
                <ConvoList
                    selectedFilter={selectedFilter}
                    searchQuery={searchQuery}
                />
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

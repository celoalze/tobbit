import React, { useCallback } from 'react';
import { View, StyleSheet, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useRouter, usePathname } from 'expo-router';
import { FlashList } from '@shopify/flash-list';

import { Screen, Header, AppText, Spinner } from '@/design/components';
import { useTheme } from '@/design/theme';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@/core/config';
import { useLayout } from '@/core/contexts/LayoutContext';
import { useConvoRequestsList } from '@/features/messages/hooks/useConversations';
import { ConvoItem } from '@/features/messages/components/ConvoItem';
import { ConvoView } from '@/features/messages/types';

export default function MessageRequestsScreen() {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const pathname = usePathname();
    const { setActiveSection } = useLayout();

    const activeId = React.useMemo(() => {
        const match = pathname.match(/^\/messages\/([^/]+)/);
        if (match && match[1] !== 'requests') {
            return match[1];
        }
        return undefined;
    }, [pathname]);

    useFocusEffect(
        useCallback(() => {
            setActiveSection('messages');
        }, [setActiveSection])
    );

    const {
        data,
        isLoading,
        isRefetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        refetch,
    } = useConvoRequestsList();

    const requests = data?.pages.flatMap((page) => page.requests) || [];

    const handlePressConvo = (convo: ConvoView) => {
        router.push(`/messages/${convo.id}` as any);
    };

    if (isLoading) {
        return (
            <Screen noPadding style={{ flex: 1, backgroundColor: theme.colors.background }}>
                <Header
                    showBackButton
                    title={t('messages.messageRequests') || 'Message Requests'}
                    variant="large"
                    borderBottom
                />
                <View style={styles.centerContainer}>
                    <Spinner size="large" />
                </View>
            </Screen>
        );
    }

    return (
        <Screen noPadding safeAreaEdges={['left', 'right', 'top']}>
            <SeoHead
                title={`${t('messages.messageRequests') || 'Message Requests'} - ${APP_NAME}`}
                description="Incoming direct message requests."
            />

            <Header
                showBackButton
                title={t('messages.messageRequests') || 'Message Requests'}
                variant="large"
                borderBottom
            />

            <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
                <FlashList
                    data={requests as any[]}
                    extraData={activeId}
                    keyExtractor={(item) => item.id}
                    onEndReached={() => {
                        if (hasNextPage && !isFetchingNextPage) {
                            fetchNextPage();
                        }
                    }}
                    onEndReachedThreshold={0.5}
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefetching && !isFetchingNextPage}
                            onRefresh={refetch}
                            tintColor={theme.colors.primary}
                            colors={[theme.colors.primary]}
                        />
                    }
                    renderItem={({ item }) => (
                        <ConvoItem
                            convo={item}
                            isActive={item.id === activeId}
                            onPress={() => handlePressConvo(item)}
                            isRequest={true}
                        />
                    )}
                    ListFooterComponent={() =>
                        isFetchingNextPage ? (
                            <View style={styles.footerLoader}>
                                <Spinner size="small" />
                            </View>
                        ) : null
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <AppText color={theme.colors.textSecondary} style={{ textAlign: 'center' }}>
                                {t('messages.emptyRequests') || 'No message requests.'}
                            </AppText>
                        </View>
                    }
                />
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    footerLoader: {
        paddingVertical: 16,
        alignItems: 'center',
    },
    emptyContainer: {
        padding: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

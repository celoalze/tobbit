import React, { useEffect, useState, useCallback } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { getProfilePath, WEB_APP_BASE } from '@/core/config';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';

import { Screen } from '@/design/components/navigation';
import { Header } from '@/design/components/header';
import { AppText } from '@/design/components/typography';
import { Row, Stack } from '@/design/components/lists';
import { Icon } from '@/design/components/icons';
import { IconButton } from '@/design/components/buttons';
import { Menu, MenuItem } from '@/design/components/menus';
import { Modal, Portal } from '@/design/components/dialogs';
import { SearchBar } from '@/design/components/search';
import { Avatar } from '@/design/components/icons';
import { useListMembers } from '@/features/lists/hooks/useListMembers';
import { usePinnedItems } from '@/features/lists/hooks/usePinnedItems';
import { useLists } from '@/features/lists/hooks/useLists';
import { ProfileList } from '@/features/user/ProfileList';
import { useSession } from '@/core/state/session';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

interface ListDetailScreenProps {
    uri?: string;
    actor?: string;
    rkey?: string;
}

export const ListDetailScreen = ({ uri, actor, rkey }: ListDetailScreenProps) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const { agent } = useSession();

    const [resolvedUri, setResolvedUri] = useState<string | null>(uri || null);
    const [menuVisible, setMenuVisible] = useState(false);
    const { deleteList } = useLists();

    const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    // If actor/rkey is provided, we need to fetch profile and resolve uri
    const { data: profile, isLoading: isResolvingProfile } = useQuery({
        queryKey: ['profile', actor],
        queryFn: async () => {
            if (!agent || !actor) return null;
            const res = await agent.getProfile({ actor: actor });
            if (res.data) {
                upsertProfileCache(res.data);
            }
            return res.data;
        },
        enabled: !!agent && !!actor && !uri,
        placeholderData: (prev) => prev ?? (actor ? queryClient.getQueryData(['profile', actor]) as any : undefined),
    });

    useEffect(() => {
        if (uri) {
            setResolvedUri(uri);
        } else if (profile && rkey) {
            const resolved = `at://${profile.did}/app.bsky.graph.list/${rkey}`;
            setResolvedUri(resolved);
        }
    }, [uri, profile, rkey]);

    const { list, isLoading: isListLoading, items, removeMember, addMember } = useListMembers(resolvedUri || '');
    const { pinnedUris, togglePin } = usePinnedItems();

    const isPinned = resolvedUri ? pinnedUris.includes(resolvedUri) : false;
    const isOwner = list?.creator.did === agent?.session?.did;

    const memberDids = React.useMemo(() => items?.map((i: any) => i.subject.did) || [], [items]);

    const { data: hydratedProfiles, isLoading: isHydrating } = useQuery({
        queryKey: ['hydrated-profiles', memberDids],
        queryFn: async () => {
            if (!agent || memberDids.length === 0) return [];
            const chunks = [];
            for (let i = 0; i < memberDids.length; i += 25) {
                chunks.push(memberDids.slice(i, i + 25));
            }
            const results = await Promise.all(chunks.map(chunk =>
                agent.getProfiles({ actors: chunk })
            ));
            return results.flatMap(res => res.data.profiles);
        },
        enabled: !!agent && memberDids.length > 0,
        staleTime: 1000 * 60 * 5
    });

    const users = React.useMemo(() => {
        if (hydratedProfiles && hydratedProfiles.length > 0) {
            return hydratedProfiles;
        }
        return items?.map((item: any) => item.subject) || [];
    }, [items, hydratedProfiles]);

    const handleCopyLink = () => {
        setMenuVisible(false);
        // Clipboard functionality can be added here
    };

    const handleDelete = () => {
        setMenuVisible(false);
        if (resolvedUri) {
            deleteList.mutate(resolvedUri);
            router.back();
        }
    };

    const handleRemoveUser = (user: any) => {
        const item = items?.find((i: any) => i.subject.did === user.did);
        if (item) {
            removeMember.mutate(item.uri);
        }
    };

    const performSearch = useCallback(async (query: string) => {
        if (!query.trim() || !agent) return;
        setIsSearching(true);
        try {
            const res = await agent.searchActors({ term: query, limit: 10 });
            setSearchResults(res.data.actors);
        } catch (e) {
            console.error(e);
        } finally {
            setIsSearching(false);
        }
    }, [agent]);

    const handleAddUser = (user: any) => {
        if (!user || !user.did) return;
        addMember.mutate(user.did);
    };

    const handleGoBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/lists');
        }
    };

    const isLoading = isResolvingProfile || isListLoading || !resolvedUri || isHydrating;

    return (
        <Screen noPadding>
            <Header
                showBackButton
                onBackPress={handleGoBack}
                leftContent={
                    list?.avatar ? (
                        <Avatar uri={list.avatar} size={32} />
                    ) : (
                        <View style={{ width: 32, height: 32, borderRadius: 4, backgroundColor: theme.colors.surfaceVariant, alignItems: 'center', justifyContent: 'center' }}>
                            <Icon name="list" size={16} color={theme.colors.textSecondary} />
                        </View>
                    )
                }
                title={list?.name || t('lists.details')}
                subtitle={list?.creator.handle ? t('lists.by', { handle: list?.creator.handle }) : undefined}
                rightContent={
                    <Row align="center">
                        {resolvedUri && isOwner && (
                            <IconButton
                                icon="person-add"
                                size={24}
                                onPress={() => setAddMemberModalVisible(true)}
                            />
                        )}
                        <IconButton
                            icon={isPinned ? 'pin' : 'pin-off'}
                            size={24}
                            onPress={() => resolvedUri && togglePin.mutate(resolvedUri)}
                            accessibilityLabel={isPinned ? 'Unpin' : 'Pin'}
                        />
                        <Menu
                            visible={menuVisible}
                            onDismiss={() => setMenuVisible(false)}
                            anchor={
                                <IconButton
                                    icon="more-vertical"
                                    size={24}
                                    onPress={() => setMenuVisible(true)}
                                />
                            }
                        >
                            <MenuItem onPress={handleCopyLink} title={t('lists.copyLink')} leadingIcon="copy" />
                            {isOwner ? (
                                <>
                                    <MenuItem onPress={() => {}} title={t('lists.edit')} leadingIcon="edit" />
                                    <MenuItem onPress={handleDelete} title={t('lists.delete')} leadingIcon="delete" />
                                </>
                            ) : (
                                <MenuItem onPress={() => {}} title={t('lists.report')} leadingIcon="flag" />
                            )}
                        </Menu>
                    </Row>
                }
            />

            {isLoading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                </View>
            ) : (
                <View style={{ flex: 1 }}>
                    <ProfileList
                        users={users}
                        variant="list"
                        showFollowButton={!isOwner}
                        onRemoveUser={isOwner ? handleRemoveUser : undefined}
                        ListHeaderComponent={
                            <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.outlineVariant }}>
                                {list?.description && (
                                    <AppText style={{ marginBottom: 12 }}>{list.description}</AppText>
                                )}
                                <Row align="center" style={{ backgroundColor: theme.colors.surfaceVariant, padding: 8, borderRadius: 8, marginBottom: 8 }}>
                                    <AppText variant="label" numberOfLines={1} color={theme.colors.primary} style={{ flex: 1, fontSize: fontSize.xs }}>
                                        {`${WEB_APP_BASE}/profile/${list?.creator.handle}/lists/${resolvedUri.split('/').pop()}`}
                                    </AppText>
                                </Row>
                                <AppText style={{ fontSize: fontSize.xs, color: theme.colors.textSecondary }}>
                                    {t('lists.memberCount', { count: items?.length || 0 })}
                                </AppText>
                            </View>
                        }
                        onUserPress={(user) => {
                            router.push(getProfilePath(user.handle) as any);
                        }}
                    />
                </View>
            )}

            <Portal>
                <Modal
                    visible={addMemberModalVisible}
                    onDismiss={() => setAddMemberModalVisible(false)}
                >
                    <View style={{ flex: 1, maxHeight: '80%' }}>
                        <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.outlineVariant }}>
                            <AppText variant="h3" style={{ marginBottom: 8 }}>{t('lists.addMember')}</AppText>
                            <SearchBar
                                placeholder={t('lists.searchUsers')}
                                onChangeText={(text) => {
                                    setSearchQuery(text);
                                    if (text.length > 2) performSearch(text);
                                }}
                                value={searchQuery}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            {searchResults.length > 0 ? (
                                <ProfileList
                                    users={searchResults}
                                    variant="list"
                                    showFollowButton={false}
                                    onUserPress={handleAddUser}
                                />
                            ) : (
                                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                                    <AppText color={theme.colors.textSecondary}>{t('lists.typeToSearch')}</AppText>
                                </View>
                            )}
                        </View>
                        <View style={{ padding: 8, alignItems: 'flex-end' }}>
                            <IconButton icon="dismiss" size={24} onPress={() => setAddMemberModalVisible(false)} />
                        </View>
                    </View>
                </Modal>
            </Portal>
        </Screen>
    );
};

export default ListDetailScreen;

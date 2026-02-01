import React, { useEffect, useState, useCallback } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getProfilePath } from '@/core/config';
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
import { Searchbar } from '@/design/components/search';
import { Avatar } from '@/design/components/icons';
import { useListMembers } from '@/features/list/hooks/useListMembers';
import { usePinnedItems } from '@/features/list/hooks/usePinnedItems';
import { useLists } from '@/features/list/hooks/useLists';
import { ProfileList } from '@/features/user/ProfileList';
import { useSession } from '@/core/state/session';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

export default function ListDetailsScreen() {
    const { actor, rkey } = useLocalSearchParams<{ actor: string, rkey: string }>();
    const handle = actor;
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const { agent } = useSession();

    const [resolvedUri, setResolvedUri] = useState<string | null>(null);
    const [menuVisible, setMenuVisible] = useState(false);
    const { deleteList } = useLists();

    const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    const { data: profile, isLoading: isResolving } = useQuery({
        queryKey: ['profile', handle],
        queryFn: async () => {
            if (!agent || !handle) return null;
            const res = await agent.getProfile({ actor: handle });
            return res.data;
        },
        enabled: !!agent && !!handle,
        placeholderData: () => queryClient.getQueryData(['profile', handle]),
        keepPreviousData: true,
        onSuccess: (data) => upsertProfileCache(data),
    });

    useEffect(() => {
        if (profile && rkey) {
            const uri = `at://${profile.did}/app.bsky.graph.list/${rkey}`;
            setResolvedUri(uri);
        }
    }, [profile, rkey]);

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

    const isLoading = isResolving || isListLoading || !resolvedUri || isHydrating;

    return (
        <Screen noPadding>
            <Header
                showBackButton
                leftContent={
                    list?.avatar ? (
                        <Avatar uri={list.avatar} size={32} />
                    ) : (
                        <View style={{ width: 32, height: 32, borderRadius: 4, backgroundColor: theme.colors.surfaceVariant, alignItems: 'center', justifyContent: 'center' }}>
                            <Icon name="ListIcon" size={16} color={theme.colors.textSecondary} />
                        </View>
                    )
                }
                title={list?.name || t('lists.details', 'List Details')}
                subtitle={list?.creator.handle ? t('lists.by', 'by @{{handle}}', { handle: list?.creator.handle }) : undefined}
                rightContent={
                    <Row align="center">
                        {resolvedUri && isOwner && (
                            <IconButton
                                icon="PersonAddIcon"
                                size={24}
                                onPress={() => setAddMemberModalVisible(true)}
                            />
                        )}
                        <Menu
                            visible={menuVisible}
                            onDismiss={() => setMenuVisible(false)}
                            anchor={
                                <IconButton
                                    icon="MoreVerticalIcon"
                                    size={24}
                                    onPress={() => setMenuVisible(true)}
                                />
                            }
                        >
                            <MenuItem onPress={handleCopyLink} title={t('lists.copyLink', 'Copy Link')} icon="CopyIcon" />
                            {isOwner ? (
                                <>
                                    <MenuItem onPress={() => { }} title={t('lists.edit', 'Edit List')} icon="EditIcon" />
                                    <MenuItem onPress={handleDelete} title={t('lists.delete', 'Delete List')} icon="DeleteIcon" />
                                </>
                            ) : (
                                <MenuItem onPress={() => { }} title={t('lists.report', 'Report List')} icon="FlagIcon" />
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
                            <AppText variant="h3" style={{ marginBottom: 8 }}>{t('lists.addMember', 'Add Member')}</AppText>
                            <Searchbar
                                placeholder={t('lists.searchUsers', 'Search users...')}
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
                                    <AppText color={theme.colors.textSecondary}>{t('lists.typeToSearch', 'Type to search users')}</AppText>
                                </View>
                            )}
                        </View>
                        <View style={{ padding: 8, alignItems: 'flex-end' }}>
                            <IconButton icon="DismissIcon" size={24} onPress={() => setAddMemberModalVisible(false)} />
                        </View>
                    </View>
                </Modal>
            </Portal>
        </Screen>
    );
}

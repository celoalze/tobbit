import React, { useCallback, useMemo, useState } from 'react';
import { View, ActivityIndicator, Share } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useTheme } from '@/design/theme';
import { Header } from '@/design/components/header';
import { AppText } from '@/design/components/typography/AppText';
import { Row } from '@/design/components/lists';
import { Button, IconButton } from '@/design/components/buttons';
import { SearchBar } from '@/design/components/search';
import { Modal, Portal } from '@/design/components/dialogs';
import { spacing } from '@/design/tokens/spacing';
import { ProfileList } from '@/features/user/ProfileList';
import { useListMembers } from '@/features/list/hooks/useListMembers';
import { useSession } from '@/core/state/session';
import { getStarterPackRecord, getStarterPackName, parseStarterPackUri, serializeFeedUris } from './utils';
import { useStarterPack, useStarterPackMutations } from './useStarterPacks';
import StarterPackFormModal from './StarterPackFormModal';
import { useQuery } from '@tanstack/react-query';
import { Menu, MenuItem } from '@/design/components/menus';
import { getProfilePath } from '@/core/config';
import * as Clipboard from 'expo-clipboard';
import { BASE_URL } from '@/core/config';

interface StarterPackDetailProps {
    starterPackUri: string;
}

export const StarterPackDetail = ({ starterPackUri }: StarterPackDetailProps) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const { agent, session } = useSession();
    const { data: starterPack, isLoading, isError } = useStarterPack(starterPackUri);
    const { updateStarterPack, deleteStarterPack } = useStarterPackMutations();

    const record = useMemo(() => getStarterPackRecord(starterPack?.record), [starterPack?.record]);
    const starterPackName = starterPack ? getStarterPackName(starterPack.record, t('starterPack.untitled', 'Untitled starter pack')) : '';

    const isOwner = starterPack?.creator.did === session?.did;
    const listUri = starterPack?.list?.uri;

    const { items, isLoading: isListLoading, addMember, removeMember } = useListMembers(listUri || '');

    const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [isFollowingAll, setIsFollowingAll] = useState(false);
    const [infoModalVisible, setInfoModalVisible] = useState(false);
    const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

    const memberDids = useMemo(() => items?.map((i: any) => i.subject.did) || [], [items]);

    const { data: hydratedProfiles } = useQuery({
        queryKey: ['starter-pack-members', memberDids],
        queryFn: async () => {
            if (!agent || memberDids.length === 0) return [];
            const chunks: string[][] = [];
            for (let i = 0; i < memberDids.length; i += 25) {
                chunks.push(memberDids.slice(i, i + 25));
            }
            const results = await Promise.all(chunks.map((chunk) => agent.getProfiles({ actors: chunk })));
            return results.flatMap((res) => res.data.profiles);
        },
        enabled: !!agent && memberDids.length > 0,
        staleTime: 1000 * 60 * 5,
    });

    const users = useMemo(() => {
        if (hydratedProfiles && hydratedProfiles.length > 0) return hydratedProfiles as any[];
        return items?.map((item: any) => item.subject) || [];
    }, [items, hydratedProfiles]);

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

    const handleRemoveUser = (user: any) => {
        const item = items?.find((i: any) => i.subject.did === user.did);
        if (item) {
            removeMember.mutate(item.uri);
        }
    };

    const handleAddUser = (user: any) => {
        if (!user || !user.did) return;
        addMember.mutate(user.did);
    };

    const handleSaveEdit = (payload: { name: string; description?: string; feeds?: string[] }) => {
        if (!starterPack) return;
        updateStarterPack.mutate({
            uri: starterPack.uri,
            name: payload.name,
            description: payload.description,
            feeds: payload.feeds,
        });
        setEditModalVisible(false);
    };

    const handleDelete = () => {
        if (!starterPack) return;
        deleteStarterPack.mutate(
            { uri: starterPack.uri, listUri: starterPack.list?.uri },
            {
                onSuccess: () => {
                    router.back();
                },
                onError: (e) => {
                    console.error('Failed to delete starter pack', e);
                },
            }
        );
    };

    const parsedUri = parseStarterPackUri(starterPack?.uri || '');
    const shareHandle = starterPack?.creator?.handle || parsedUri?.did || session?.handle || session?.did || '';
    const shareRkey = parsedUri?.rkey || '';
    const shareUrl = shareHandle && shareRkey ? `${BASE_URL}/starter-pack/${shareHandle}/${shareRkey}` : '';

    const handleCopyLink = React.useCallback(async () => {
        if (!shareUrl) return;
        await Clipboard.setStringAsync(shareUrl);
        setMenuVisible(false);
    }, [shareUrl]);

    const handleShare = React.useCallback(async () => {
        if (!shareUrl) return;
        try {
            await Share.share({
                message: shareUrl,
                url: shareUrl,
            });
        } catch (e) {
            console.error('Share failed:', e);
        }
    }, [shareUrl]);

    const handleReport = React.useCallback(() => {
        console.log('Report starter pack');
        setMenuVisible(false);
    }, []);

    const handleFollowAll = React.useCallback(async () => {
        if (!agent || !items?.length) return;
        setIsFollowingAll(true);
        try {
            const targets = items
                .map((item: any) => item.subject)
                .filter((subject: any) => subject?.did && subject.did !== session?.did);

            await Promise.allSettled(targets.map((subject: any) => agent.follow(subject.did)));
        } catch (e) {
            console.error('Failed to follow all:', e);
        } finally {
            setIsFollowingAll(false);
        }
    }, [agent, items, session?.did]);

    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator color={theme.colors.primary} />
            </View>
        );
    }
    if (isError || !starterPack) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg }}>
                <AppText variant="body" color={theme.colors.textSecondary} style={{ textAlign: 'center' }}>
                    {t('starterPack.notFound', 'That starter pack could not be found.')}
                </AppText>
            </View>
        );
    }

    return (
        <View style={{ flex: 1 }}>
            <Header
                showBackButton
                title={starterPackName}
                subtitle={t('starterPack.profilesCount', '{{count}} profiles', { count: starterPack.list?.listItemCount ?? items?.length ?? 0 })}
                rightContent={
                    <Row align="center">
                        {!isOwner && (
                            <Button
                                variant="primary"
                                size="sm"
                                label={t('starterPack.followAll', 'Follow all')}
                                onPress={handleFollowAll}
                                loading={isFollowingAll}
                                style={{ marginRight: spacing.xs }}
                            />
                        )}
                        {isOwner && (
                            <IconButton icon="person-add" size={24} onPress={() => setAddMemberModalVisible(true)} />
                        )}
                        <IconButton
                            icon="info"
                            size={24}
                            onPress={() => setInfoModalVisible(true)}
                        />
                        <Menu
                            visible={menuVisible}
                            onDismiss={() => setMenuVisible(false)}
                            anchor={(
                                <IconButton
                                    icon="more-vertical"
                                    size={24}
                                    onPress={() => setMenuVisible(true)}
                                />
                            )}
                        >
                            {isOwner ? (
                                <>
                                    <MenuItem
                                        title={t('starterPack.copyLink', 'Copy link')}
                                        leadingIcon="copy"
                                        onPress={handleCopyLink}
                                    />
                                    <MenuItem
                                        title={t('starterPack.share', 'Share')}
                                        leadingIcon="share"
                                        onPress={() => {
                                            setMenuVisible(false);
                                            handleShare();
                                        }}
                                    />
                                    <MenuItem
                                        title={t('starterPack.edit', 'Edit starter pack')}
                                        leadingIcon="edit"
                                        onPress={() => {
                                            setMenuVisible(false);
                                            setEditModalVisible(true);
                                        }}
                                    />
                                    <MenuItem
                                        title={t('starterPack.delete', 'Delete starter pack')}
                                        leadingIcon="delete"
                                        onPress={() => {
                                            setMenuVisible(false);
                                            setDeleteConfirmVisible(true);
                                        }}
                                    />
                                </>
                            ) : (
                                <>
                                    <MenuItem
                                        title={t('starterPack.copyLink', 'Copy link')}
                                        leadingIcon="copy"
                                        onPress={handleCopyLink}
                                    />
                                    <MenuItem
                                        title={t('starterPack.share', 'Share')}
                                        leadingIcon="share"
                                        onPress={() => {
                                            setMenuVisible(false);
                                            handleShare();
                                        }}
                                    />
                                    <MenuItem
                                        title={t('starterPack.report', 'Report')}
                                        leadingIcon="flag"
                                        onPress={handleReport}
                                    />
                                </>
                            )}
                        </Menu>
                    </Row>
                }
            />

            {isListLoading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator color={theme.colors.primary} />
                </View>
            ) : (
                <ProfileList
                    users={users}
                    variant="list"
                    showFollowButton={!isOwner}
                    onRemoveUser={isOwner ? handleRemoveUser : undefined}
                    onUserPress={(user) => router.push(getProfilePath(user.handle) as any)}
                />
            )}

            <Portal>
                <Modal visible={infoModalVisible} onDismiss={() => setInfoModalVisible(false)}>
                    <View style={{ minWidth: 320, maxWidth: 520 }}>
                        <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
                            {starterPackName}
                        </AppText>
                        {record?.description ? (
                            <AppText variant="body" style={{ marginBottom: spacing.sm }}>
                                {record.description}
                            </AppText>
                        ) : null}
                        <AppText variant="caption" color={theme.colors.textSecondary}>
                            {t('starterPack.createdBy', 'Created by {{handle}}', {
                                handle: starterPack.creator?.handle ? `@${starterPack.creator.handle}` : starterPack.creator?.displayName || '',
                            })}
                        </AppText>
                        <View style={{ marginTop: spacing.md, alignItems: 'flex-end' }}>
                            <Button
                                variant="ghost"
                                size="sm"
                                label={t('common.close', 'Close')}
                                onPress={() => setInfoModalVisible(false)}
                            />
                        </View>
                    </View>
                </Modal>
                <Modal visible={deleteConfirmVisible} onDismiss={() => setDeleteConfirmVisible(false)}>
                    <View style={{ minWidth: 320, maxWidth: 520 }}>
                        <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
                            {t('starterPack.deleteConfirmTitle', 'Delete starter pack?')}
                        </AppText>
                        <AppText variant="body" style={{ marginBottom: spacing.md }}>
                            {t('starterPack.deleteConfirmBody', 'Are you sure you want to delete this starter pack?')}
                        </AppText>
                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                            <Button
                                variant="ghost"
                                size="sm"
                                label={t('common.cancel', 'Cancel')}
                                onPress={() => setDeleteConfirmVisible(false)}
                                style={{ marginRight: spacing.sm }}
                            />
                            <Button
                                variant="danger"
                                size="sm"
                                label={t('starterPack.delete', 'Delete starter pack')}
                                onPress={() => {
                                    setDeleteConfirmVisible(false);
                                    handleDelete();
                                }}
                                loading={deleteStarterPack.isPending}
                                disabled={deleteStarterPack.isPending}
                            />
                        </View>
                    </View>
                </Modal>
                <Modal visible={addMemberModalVisible} onDismiss={() => setAddMemberModalVisible(false)}>
                    <View style={{ flex: 1, maxHeight: '80%', minWidth: 320 }}>
                        <View style={{ paddingBottom: spacing.sm }}>
                            <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
                                {t('starterPack.addPeople', 'Add people')}
                            </AppText>
                            <SearchBar
                                placeholder={t('starterPack.searchPeople', 'Search people...')}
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
                                    <AppText color={theme.colors.textSecondary}>
                                        {isSearching
                                            ? t('common.loading', 'Loading...')
                                            : t('starterPack.typeToSearch', 'Type to search people')}
                                    </AppText>
                                </View>
                            )}
                        </View>
                        <View style={{ paddingTop: spacing.sm, alignItems: 'flex-end' }}>
                            <Button
                                variant="ghost"
                                size="sm"
                                label={t('common.close', 'Close')}
                                onPress={() => setAddMemberModalVisible(false)}
                            />
                        </View>
                    </View>
                </Modal>
            </Portal>

            <StarterPackFormModal
                visible={editModalVisible}
                onDismiss={() => setEditModalVisible(false)}
                mode="edit"
                initialName={record?.name || starterPackName}
                initialDescription={record?.description || ''}
                initialFeeds={serializeFeedUris(record?.feeds)}
                onSubmit={handleSaveEdit}
                isSubmitting={updateStarterPack.isPending}
            />
        </View>
    );
};

export default StarterPackDetail;

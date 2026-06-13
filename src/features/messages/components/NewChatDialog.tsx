import React, { useState, useEffect } from 'react';
import {
    View,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet,
    ScrollView,
} from 'react-native';
import { useDebounce } from 'use-debounce';
import { useTranslation } from 'react-i18next';

import { Modal, TextField, Avatar, AppText, Icon, Chip } from '@/design/components';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { useSession } from '@/core/state/session';
import { useCreateConvo, useCreateGroupChat } from '../hooks/useConversations';

interface NewChatDialogProps {
    visible: boolean;
    onDismiss: () => void;
}

export function NewChatDialog({ visible, onDismiss }: NewChatDialogProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { agent } = useSession();
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedQuery] = useDebounce(searchQuery, 300);
    const [results, setResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [suggestions, setSuggestions] = useState<any[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);

    // Group Chat creation state
    const [mode, setMode] = useState<'search' | 'group-select-members' | 'group-enter-name'>('search');
    const [selectedMembers, setSelectedMembers] = useState<any[]>([]);
    const [groupNameText, setGroupNameText] = useState('');

    const createConvo = useCreateConvo();
    const createGroupMutation = useCreateGroupChat();

    useEffect(() => {
        if (!visible) {
            setSearchQuery('');
            setResults([]);
            setMode('search');
            setSelectedMembers([]);
            setGroupNameText('');
            return;
        }
    }, [visible]);

    useEffect(() => {
        if (!visible || !agent) return;

        async function fetchSuggestions() {
            setLoadingSuggestions(true);
            try {
                const res = await agent.app.bsky.actor.getSuggestions({
                    limit: 15,
                });
                setSuggestions(res.data.actors || []);
            } catch (err) {
                console.error('Failed to fetch suggestions:', err);
            } finally {
                setLoadingSuggestions(false);
            }
        }

        fetchSuggestions();
    }, [visible, agent]);

    useEffect(() => {
        async function fetchActors() {
            if (!agent || !debouncedQuery.trim()) {
                setResults([]);
                return;
            }

            setLoading(true);
            try {
                const res = await agent.app.bsky.actor.searchActorsTypeahead({
                    q: debouncedQuery,
                    limit: 10,
                });
                setResults(res.data.actors || []);
            } catch (err) {
                console.error('Failed to search actors:', err);
            } finally {
                setLoading(false);
            }
        }

        fetchActors();
    }, [debouncedQuery, agent]);

    const handleSelectUser = (otherUserDid: string) => {
        createConvo.mutate(
            { otherUserDid },
            {
                onSuccess: () => {
                    onDismiss();
                },
            }
        );
    };

    const handleToggleMember = (member: any) => {
        setSelectedMembers((prev) => {
            if (prev.some((m) => m.did === member.did)) {
                return prev.filter((m) => m.did !== member.did);
            } else {
                return [...prev, member];
            }
        });
    };

    const handleCreateGroup = () => {
        if (selectedMembers.length === 0) return;
        createGroupMutation.mutate(
            {
                name: groupNameText.trim() || t('messages.groupChat') || 'Group Chat',
                members: selectedMembers.map((m) => m.did),
            },
            {
                onSuccess: () => {
                    onDismiss();
                },
            }
        );
    };

    const showSuggestions = !searchQuery.trim();
    const dataToShow = showSuggestions ? suggestions : results;
    const isListLoading = showSuggestions ? loadingSuggestions : loading;

    const renderHeader = () => {
        if (mode === 'group-select-members') {
            return (
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => {
                            setMode('search');
                            setSelectedMembers([]);
                        }}
                        accessibilityLabel={t('common.back') || 'Back'}
                        accessibilityRole="button"
                    >
                        <Icon name="chevron-left" size={24} color={theme.colors.textPrimary} />
                    </TouchableOpacity>
                    <AppText variant="h3" style={{ flex: 1, marginLeft: spacing.xs }}>
                        {t('messages.newGroupChatTitle') || 'New Group'}
                    </AppText>
                    <TouchableOpacity
                        onPress={() => setMode('group-enter-name')}
                        disabled={selectedMembers.length === 0}
                        style={{ opacity: selectedMembers.length === 0 ? 0.5 : 1 }}
                        accessibilityLabel={t('messages.next') || 'Next'}
                        accessibilityRole="button"
                    >
                        <AppText style={{ color: theme.colors.primary, fontWeight: '700', fontSize: fontSize.md }}>
                            {t('messages.next') || 'Next'}
                        </AppText>
                    </TouchableOpacity>
                </View>
            );
        }

        if (mode === 'group-enter-name') {
            return (
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => setMode('group-select-members')}
                        accessibilityLabel={t('common.back') || 'Back'}
                        accessibilityRole="button"
                    >
                        <Icon name="chevron-left" size={24} color={theme.colors.textPrimary} />
                    </TouchableOpacity>
                    <AppText variant="h3" style={{ flex: 1, marginLeft: spacing.xs }}>
                        {t('messages.newGroupChatTitle') || 'New Group'}
                    </AppText>
                    <TouchableOpacity
                        onPress={handleCreateGroup}
                        disabled={createGroupMutation.isPending}
                        accessibilityLabel={t('messages.createGroup') || 'Create Group'}
                        accessibilityRole="button"
                    >
                        <AppText style={{ color: theme.colors.primary, fontWeight: '700', fontSize: fontSize.md }}>
                            {t('messages.createGroup') || 'Create'}
                        </AppText>
                    </TouchableOpacity>
                </View>
            );
        }

        return (
            <View style={styles.header}>
                <AppText variant="h3">{t('navigation.create') || 'New Chat'}</AppText>
                <TouchableOpacity
                    onPress={onDismiss}
                    accessibilityLabel={t('common.cancel') || 'Cancel'}
                    accessibilityRole="button"
                >
                    <Icon name="dismiss" size={24} color={theme.colors.textPrimary} />
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <Modal
            visible={visible}
            onDismiss={onDismiss}
            contentContainerStyle={styles.modalContent}
        >
            {renderHeader()}

            {mode !== 'group-enter-name' && (
                <TextField
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder={t('common.search') || 'Search users...'}
                    autoFocus={mode === 'search'}
                    leadingIcon="search"
                    containerStyle={styles.searchField}
                />
            )}

            {mode === 'group-select-members' && selectedMembers.length > 0 && (
                <ScrollView
                    horizontal
                    style={styles.chipsContainer}
                    contentContainerStyle={{ gap: spacing.xxs }}
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {selectedMembers.map((member) => (
                        <Chip
                            key={member.did}
                            onClose={() => handleToggleMember(member)}
                            style={styles.chip}
                        >
                            {member.displayName || member.handle}
                        </Chip>
                    ))}
                </ScrollView>
            )}

            {createConvo.isPending || createGroupMutation.isPending ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                    <AppText style={styles.loadingText}>
                        {t('common.loading') || 'Creating chat...'}
                    </AppText>
                </View>
            ) : mode === 'group-enter-name' ? (
                <View style={{ flex: 1 }}>
                    <TextField
                        value={groupNameText}
                        onChangeText={setGroupNameText}
                        placeholder={t('messages.groupName') || 'Group name'}
                        autoFocus
                        containerStyle={styles.searchField}
                    />
                    <View style={styles.membersReviewHeader}>
                        <AppText style={[styles.suggestionsHeaderText, { color: theme.colors.textSecondary }]}>
                            {t('messages.suggestions') || 'Members'} ({selectedMembers.length})
                        </AppText>
                    </View>
                    <FlatList
                        data={selectedMembers}
                        keyExtractor={(item) => item.did}
                        keyboardShouldPersistTaps="handled"
                        renderItem={({ item }) => (
                            <View style={[styles.resultItem, { borderBottomColor: theme.colors.border }]}>
                                <Avatar uri={item.avatar} label={item.displayName || item.handle} size={40} />
                                <View style={styles.resultInfo}>
                                    <AppText style={{ fontWeight: '600' }} numberOfLines={1}>
                                        {item.displayName || item.handle}
                                    </AppText>
                                    <AppText color={theme.colors.textSecondary} numberOfLines={1}>
                                        @{item.handle}
                                    </AppText>
                                </View>
                                <TouchableOpacity
                                    onPress={() => handleToggleMember(item)}
                                    style={styles.deleteButton}
                                    accessibilityLabel="Remove member"
                                    accessibilityRole="button"
                                >
                                    <Icon name="dismiss" size={20} color={theme.colors.textSecondary} />
                                </TouchableOpacity>
                            </View>
                        )}
                    />
                </View>
            ) : isListLoading && dataToShow.length === 0 ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={dataToShow}
                    keyExtractor={(item) => item.did}
                    keyboardShouldPersistTaps="handled"
                    renderItem={({ item }) => {
                        const isSelected = selectedMembers.some((m) => m.did === item.did);
                        const inGroupMode = mode === 'group-select-members';

                        return (
                            <TouchableOpacity
                                onPress={() => (inGroupMode ? handleToggleMember(item) : handleSelectUser(item.did))}
                                style={[styles.resultItem, { borderBottomColor: theme.colors.border }]}
                                accessibilityRole="button"
                                accessibilityLabel={item.displayName || item.handle}
                            >
                                <Avatar uri={item.avatar} label={item.displayName || item.handle} size={40} />
                                <View style={styles.resultInfo}>
                                    <AppText style={{ fontWeight: '600' }} numberOfLines={1}>
                                        {item.displayName || item.handle}
                                    </AppText>
                                    <AppText color={theme.colors.textSecondary} numberOfLines={1}>
                                        @{item.handle}
                                    </AppText>
                                </View>
                                {inGroupMode && (
                                    <View style={styles.checkboxContainer}>
                                        <Icon
                                            name={isSelected ? 'checkbox-checked' : 'checkbox-unchecked'}
                                            size={24}
                                            color={isSelected ? theme.colors.primary : theme.colors.textSecondary}
                                        />
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    }}
                    ListHeaderComponent={
                        showSuggestions && mode === 'search' ? (
                            <View style={styles.listHeader}>
                                <TouchableOpacity
                                    onPress={() => setMode('group-select-members')}
                                    style={[styles.groupChatItem, { borderBottomColor: theme.colors.border }]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('messages.newGroupChat') || 'New group conversation'}
                                >
                                    <View style={[styles.groupIconContainer, { backgroundColor: theme.colors.surfaceVariant }]}>
                                        <Icon name="people" size={20} color={theme.colors.textPrimary} />
                                    </View>
                                    <AppText style={[styles.groupChatText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                                        {t('messages.newGroupChat') || 'New group conversation'}
                                    </AppText>
                                    <Icon name="chevron-right" size={20} color={theme.colors.textSecondary} />
                                </TouchableOpacity>

                                <View style={styles.suggestionsHeader}>
                                    <AppText style={[styles.suggestionsHeaderText, { color: theme.colors.textSecondary }]}>
                                        {t('messages.suggestions') || 'Suggestions'}
                                    </AppText>
                                </View>
                            </View>
                        ) : showSuggestions && mode === 'group-select-members' ? (
                            <View style={styles.suggestionsHeader}>
                                <AppText style={[styles.suggestionsHeaderText, { color: theme.colors.textSecondary }]}>
                                    {t('messages.suggestions') || 'Suggestions'}
                                </AppText>
                            </View>
                        ) : null
                    }
                    ListEmptyComponent={
                        debouncedQuery.trim() ? (
                            <View style={styles.emptyContainer}>
                                <AppText color={theme.colors.textSecondary}>
                                    {t('search.noResults') || 'No users found'}
                                </AppText>
                            </View>
                        ) : (
                            !isListLoading ? (
                                <View style={styles.emptyContainer}>
                                    <AppText color={theme.colors.textSecondary}>
                                        {t('messages.emptySuggestions') || 'No suggestions available'}
                                    </AppText>
                                </View>
                            ) : null
                        )
                    }
                />
            )}
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContent: {
        width: '100%',
        maxWidth: 500,
        height: '80%',
        maxHeight: 600,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    searchField: {
        marginBottom: spacing.xs,
    },
    chipsContainer: {
        flexDirection: 'row',
        maxHeight: 48,
        marginBottom: spacing.xs,
    },
    chip: {
        marginRight: spacing.xxs,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.md,
    },
    loadingText: {
        marginTop: spacing.xs,
    },
    listHeader: {
        marginBottom: spacing.xs,
    },
    groupChatItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.xs,
        borderBottomWidth: 0.5,
    },
    groupIconContainer: {
        width: 40,
        height: 40,
        borderRadius: radius.full,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.xs,
    },
    groupChatText: {
        flex: 1,
        fontSize: fontSize.md,
        fontWeight: '600',
    },
    suggestionsHeader: {
        paddingTop: spacing.sm,
        paddingBottom: spacing.xs,
    },
    suggestionsHeaderText: {
        fontSize: fontSize.sm,
        fontWeight: '700',
    },
    resultItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.xs,
        borderBottomWidth: 0.5,
    },
    resultInfo: {
        marginLeft: spacing.xs,
        flex: 1,
    },
    checkboxContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: spacing.xxs,
    },
    membersReviewHeader: {
        paddingVertical: spacing.xs,
    },
    deleteButton: {
        padding: spacing.xs,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContainer: {
        padding: spacing.md,
        alignItems: 'center',
    },
});

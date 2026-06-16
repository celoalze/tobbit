import React, { useState, useEffect } from 'react';
import {
    View,
    FlatList,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { useDebounce } from 'use-debounce';
import { useTranslation } from 'react-i18next';

import { Modal, TextField, Avatar, AppText, Icon, Chip, Spinner, Button } from '@/design/components';
import { InboxProfileRow } from '@/features/inbox/InboxProfileRow';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { useSession } from '@/core/state/session';
import { useAddGroupMembersMutation } from '../hooks/useConversations';

interface AddMembersDialogProps {
    visible: boolean;
    onDismiss: () => void;
    convoId: string;
    existingMembers: any[];
}

export function AddMembersDialog({ visible, onDismiss, convoId, existingMembers }: AddMembersDialogProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { agent } = useSession();
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedQuery] = useDebounce(searchQuery, 300);
    const [results, setResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [suggestions, setSuggestions] = useState<any[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [selectedMembers, setSelectedMembers] = useState<any[]>([]);

    const addMembersMutation = useAddGroupMembersMutation();

    useEffect(() => {
        if (!visible) {
            setSearchQuery('');
            setResults([]);
            setSelectedMembers([]);
            return;
        }
    }, [visible]);

    // Fetch actor suggestions on load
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

    // Search actors on typing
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

    const handleToggleMember = (member: any) => {
        setSelectedMembers((prev) => {
            if (prev.some((m) => m.did === member.did)) {
                return prev.filter((m) => m.did !== member.did);
            } else {
                return [...prev, member];
            }
        });
    };

    const handleAddSelected = () => {
        if (selectedMembers.length === 0) return;
        addMembersMutation.mutate(
            {
                convoId,
                members: selectedMembers.map((m) => m.did),
            },
            {
                onSuccess: () => {
                    onDismiss();
                },
            }
        );
    };

    // Filter out users who are already in the group
    const existingDids = new Set(existingMembers.map((m) => m.did));

    const filteredSuggestions = suggestions.filter((actor) => !existingDids.has(actor.did));
    const filteredResults = results.filter((actor) => !existingDids.has(actor.did));

    const listData = searchQuery.trim() ? filteredResults : filteredSuggestions;
    const isSearching = !!searchQuery.trim();
    const showLoading = searchQuery.trim() ? loading : loadingSuggestions;

    return (
        <Modal
            visible={visible}
            onDismiss={onDismiss}
            contentContainerStyle={styles.modalContent}
        >
            <View style={styles.header}>
                <AppText variant="title">
                    {t('messages.addMembers') || 'Add Members'}
                </AppText>
                <TouchableOpacity onPress={onDismiss}>
                    <Icon name="dismiss" size={24} color={theme.colors.textPrimary} />
                </TouchableOpacity>
            </View>

            <TextField
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('common.search') || 'Search'}
                style={styles.searchBar}
            />

            {selectedMembers.length > 0 && (
                <View style={styles.chipWrapper}>
                    <FlatList
                        data={selectedMembers}
                        horizontal
                        keyExtractor={(item) => item.did}
                        showsHorizontalScrollIndicator={false}
                        renderItem={({ item }) => (
                            <Chip
                                onClose={() => handleToggleMember(item)}
                                style={styles.chip}
                            >
                                {item.displayName || item.handle}
                            </Chip>
                        )}
                    />
                </View>
            )}

            <View style={styles.listContainer}>
                {showLoading ? (
                    <View style={styles.centerContainer}>
                        <Spinner />
                    </View>
                ) : (
                    <FlatList
                        data={searchQuery.trim() ? results : suggestions}
                        keyExtractor={(item) => item.did}
                        renderItem={({ item }) => {
                            const isSelected = selectedMembers.some((m) => m.did === item.did);
                            const isExisting = existingMembers.some((m) => m.did === item.did);

                            return (
                                <TouchableOpacity
                                    onPress={() => !isExisting && handleToggleMember(item)}
                                    activeOpacity={0.7}
                                    style={styles.userRow}
                                    disabled={isExisting}
                                >
                                    <View style={{ flex: 1, opacity: isExisting ? 0.5 : 1 }}>
                                        <InboxProfileRow
                                            profile={item}
                                            subtitle={isExisting ? (t('messages.alreadyMember') || 'Already in group') : undefined}
                                        />
                                    </View>
                                    <View style={{ marginRight: spacing.md }}>
                                        <View
                                            style={[
                                                styles.checkbox,
                                                {
                                                    borderColor: isSelected
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                                    backgroundColor: isSelected
                                                        ? theme.colors.primary
                                                        : 'transparent',
                                                },
                                            ]}
                                        >
                                            {isSelected && (
                                                <Icon name="checkmark" size={14} color={theme.colors.onPrimary} />
                                            )}
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            );
                        }}
                    />
                )}
            </View>

            <Button
                label={`${t('common.add') || 'Add'} (${selectedMembers.length})`}
                variant="primary"
                onPress={handleAddSelected}
                disabled={selectedMembers.length === 0 || addMembersMutation.isPending}
                loading={addMembersMutation.isPending}
                style={styles.addButton}
            />
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContent: {
        width: '90%',
        maxWidth: 400,
        maxHeight: '80%',
        padding: spacing.md,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    searchBar: {
        width: '100%',
        marginBottom: spacing.md,
    },
    chipWrapper: {
        marginBottom: spacing.md,
        maxHeight: 40,
    },
    chip: {
        marginRight: spacing.xs,
    },
    listContainer: {
        flex: 1,
        marginBottom: spacing.md,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    userRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.xs,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: radius.sm,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: spacing.sm,
    },
    addButton: {
        width: '100%',
        paddingVertical: spacing.sm,
    },
});

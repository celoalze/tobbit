import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, TextInput, ScrollView, TouchableOpacity, Platform, Dimensions, Pressable, Modal as RNModal } from 'react-native';
import { BottomSheet } from '../sheets/bottom/BottomSheet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';
import { Icon } from '../icons/Icon';
import { Modal } from '../dialogs/Modal';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { EMOJI_CATEGORIES, EMOJI_NAMES } from './EmojiData';

const HISTORY_KEY = '@tobbit/emoji-history';
const DEFAULT_HISTORY = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '👀', '💯'];

interface EmojiPickerProps {
    onEmojiSelect: (emoji: string) => void;
    style?: any;
}

export function EmojiPicker({ onEmojiSelect, style }: EmojiPickerProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
    const scaledFontSize = Math.round(fontSize.sm * fontScaleMultiplier);

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategoryId, setSelectedCategoryId] = useState<'history' | string>('history');
    const [history, setHistory] = useState<string[]>(DEFAULT_HISTORY);
    const [previewEmoji, setPreviewEmoji] = useState<string | null>(null);

    // Load emoji history on mount
    useEffect(() => {
        async function loadHistory() {
            try {
                const stored = await AsyncStorage.getItem(HISTORY_KEY);
                if (stored) {
                    setHistory(JSON.parse(stored));
                }
            } catch (err) {
                console.error('Failed to load emoji history:', err);
            }
        }
        loadHistory();
    }, []);

    const saveToHistory = async (emoji: string) => {
        try {
            const updated = [emoji, ...history.filter((e) => e !== emoji)].slice(0, 10);
            setHistory(updated);
            await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
        } catch (err) {
            console.error('Failed to save emoji history:', err);
        }
    };

    const handleSelect = (emoji: string) => {
        onEmojiSelect(emoji);
        saveToHistory(emoji);
    };

    const handleHover = (emoji: string) => {
        setPreviewEmoji(emoji);
    };

    // Filter emojis based on search query
    const filteredEmojis = useMemo(() => {
        if (!searchQuery) return [];
        const query = searchQuery.toLowerCase().trim();
        const results: string[] = [];
        for (const cat of EMOJI_CATEGORIES) {
            for (const emoji of cat.emojis) {
                const name = EMOJI_NAMES[emoji] || '';
                if (name.toLowerCase().includes(query)) {
                    results.push(emoji);
                }
            }
        }
        return Array.from(new Set(results));
    }, [searchQuery]);

    // Active title & emoji grid items
    const activeTitle = useMemo(() => {
        if (searchQuery) return t('emojiPicker.searchResults') || 'Search Results';
        if (selectedCategoryId === 'history') return t('emojiPicker.frequentlyUsed') || 'Frequently used';
        return EMOJI_CATEGORIES.find((cat) => cat.id === selectedCategoryId)?.name || '';
    }, [searchQuery, selectedCategoryId, t]);

    const activeEmojis = useMemo(() => {
        if (searchQuery) return filteredEmojis;
        if (selectedCategoryId === 'history') return history;
        return EMOJI_CATEGORIES.find((cat) => cat.id === selectedCategoryId)?.emojis || [];
    }, [searchQuery, selectedCategoryId, filteredEmojis, history]);

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.surface }, style]}>
            {/* Category selection row */}
            <View style={[styles.categoryBar, { borderBottomColor: theme.colors.border }]}>
                <TouchableOpacity
                    onPress={() => {
                        setSelectedCategoryId('history');
                        setSearchQuery('');
                    }}
                    style={[
                        styles.categoryButton,
                        selectedCategoryId === 'history' && !searchQuery && [styles.categoryButtonActive, { borderBottomColor: theme.colors.primary }]
                    ]}
                    accessibilityRole="tab"
                    accessibilityLabel={t('emojiPicker.history') || 'History'}
                >
                    <Icon name="access-time" size={20} color={selectedCategoryId === 'history' && !searchQuery ? theme.colors.primary : theme.colors.textSecondary} />
                </TouchableOpacity>

                {EMOJI_CATEGORIES.map((cat) => (
                    <TouchableOpacity
                        key={cat.id}
                        onPress={() => {
                            setSelectedCategoryId(cat.id);
                            setSearchQuery('');
                        }}
                        style={[
                            styles.categoryButton,
                            selectedCategoryId === cat.id && !searchQuery && [styles.categoryButtonActive, { borderBottomColor: theme.colors.primary }]
                        ]}
                        accessibilityRole="tab"
                        accessibilityLabel={cat.name}
                    >
                        <Icon name={cat.icon as any} size={20} color={selectedCategoryId === cat.id && !searchQuery ? theme.colors.primary : theme.colors.textSecondary} />
                    </TouchableOpacity>
                ))}
            </View>

            {/* Search Input Bar */}
            <View style={[styles.searchWrapper, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Icon name="search" size={18} color={theme.colors.textSecondary} style={styles.searchIcon} />
                <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder={t('emojiPicker.search') || 'Search...'}
                    placeholderTextColor={theme.colors.textSecondary}
                    style={[styles.searchInput, { color: theme.colors.textPrimary, fontSize: scaledFontSize }]}
                    autoCapitalize="none"
                    autoCorrect={false}
                    allowFontScaling={false}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
                        <Icon name="dismiss" size={18} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                )}
            </View>

            {/* Emojis Grid Area */}
            <ScrollView style={styles.gridScroll} contentContainerStyle={styles.gridScrollContent} keyboardShouldPersistTaps="handled">
                <AppText style={[styles.gridTitle, { color: theme.colors.textSecondary }]}>
                    {activeTitle}
                </AppText>

                <View style={styles.emojisGrid}>
                    {activeEmojis.map((emoji) => (
                        <TouchableOpacity
                            key={emoji}
                            onPress={() => handleSelect(emoji)}
                            onPressIn={() => handleHover(emoji)}
                            style={styles.emojiButton}
                            accessibilityRole="button"
                            accessibilityLabel={EMOJI_NAMES[emoji] || emoji}
                        >
                            <AppText style={styles.emojiText}>{emoji}</AppText>
                        </TouchableOpacity>
                    ))}

                    {activeEmojis.length === 0 && (
                        <View style={styles.emptyContainer}>
                            <AppText style={{ color: theme.colors.textSecondary }}>
                                {t('emojiPicker.noResults') || 'No emojis found.'}
                            </AppText>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* Hover / Preview footer */}
            <View style={[styles.previewBar, { borderTopColor: theme.colors.border }]}>
                <AppText style={styles.previewEmoji}>{previewEmoji || '👉'}</AppText>
                <AppText style={[styles.previewText, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                    {previewEmoji ? (EMOJI_NAMES[previewEmoji] || 'Pick an emoji...') : t('emojiPicker.placeholder') || 'Pick an emoji...'}
                </AppText>
            </View>
        </View>
    );
}

interface EmojiPickerModalProps {
    visible: boolean;
    onDismiss: () => void;
    onEmojiSelect: (emoji: string) => void;
}

export function EmojiPickerModal({ visible, onDismiss, onEmojiSelect }: EmojiPickerModalProps) {
    const theme = useTheme();

    return (
        <Modal
            visible={visible}
            onDismiss={onDismiss}
            contentContainerStyle={{
                width: 360,
                maxHeight: 460,
                padding: 0,
                overflow: 'hidden',
            }}
        >
            <EmojiPicker
                onEmojiSelect={(emoji) => {
                    onEmojiSelect(emoji);
                    onDismiss();
                }}
                style={{ flex: 1 }}
            />
        </Modal>
    );
}

interface EmojiPickerPopoverProps {
    visible: boolean;
    onDismiss: () => void;
    onEmojiSelect: (emoji: string) => void;
    anchor: React.ReactNode;
}

export function EmojiPickerPopover({
    visible,
    onDismiss,
    onEmojiSelect,
    anchor,
}: EmojiPickerPopoverProps) {
    const theme = useTheme();
    const anchorRef = useRef<View>(null);
    const [popoverPosition, setPopoverPosition] = useState<{ top: number; left: number; positionAbove: boolean } | null>(null);

    const isWeb = Platform.OS === 'web';
    const isDesktop = isWeb && Dimensions.get('window').width > 768;

    useEffect(() => {
        if (visible && anchorRef.current && isDesktop) {
            anchorRef.current.measure((x, y, width, height, pageX, pageY) => {
                const windowWidth = Dimensions.get('window').width;
                const windowHeight = Dimensions.get('window').height;
                const pickerHeight = 380;
                const pickerWidth = 360;

                const spaceBelow = windowHeight - (pageY + height);
                const positionAbove = spaceBelow < pickerHeight && pageY > pickerHeight;

                const top = positionAbove
                    ? pageY - pickerHeight - 8
                    : pageY + height + 8;

                let left = pageX;
                if (left + pickerWidth > windowWidth) {
                    left = windowWidth - pickerWidth - 16;
                }
                if (left < 16) {
                    left = 16;
                }

                setPopoverPosition({ top, left, positionAbove });
            });
        }
    }, [visible, isDesktop]);

    if (!isDesktop) {
        // Fallback for Web narrow screen (mobile browser) to use EmojiPickerModal
        if (isWeb) {
            return (
                <View>
                    <View ref={anchorRef} collapsable={false}>
                        {anchor}
                    </View>
                    <EmojiPickerModal
                        visible={visible}
                        onDismiss={onDismiss}
                        onEmojiSelect={onEmojiSelect}
                    />
                </View>
            );
        }

        // Render BottomSheet on mobile native
        return (
            <View>
                <View ref={anchorRef} collapsable={false}>
                    {anchor}
                </View>
                <BottomSheet visible={visible} onDismiss={onDismiss} title="Emoji Picker">
                    <EmojiPicker
                        onEmojiSelect={(emoji) => {
                            onEmojiSelect(emoji);
                            onDismiss();
                        }}
                        style={{ height: 320 }}
                    />
                </BottomSheet>
            </View>
        );
    }

    return (
        <View>
            <View ref={anchorRef} collapsable={false}>
                {anchor}
            </View>
            <RNModal
                visible={visible}
                transparent
                animationType="fade"
                onRequestClose={onDismiss}
            >
                <View style={{ flex: 1 }}>
                    <Pressable
                        style={[StyleSheet.absoluteFill, styles.popoverBackdrop]}
                        onPress={onDismiss}
                        accessibilityRole="button"
                        accessibilityLabel="Close emoji picker"
                    />
                    {popoverPosition && (
                        <View
                            style={[
                                styles.popoverContainer,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderRadius: theme.radius.md,
                                    position: 'absolute',
                                    top: popoverPosition.top,
                                    left: popoverPosition.left,
                                    borderColor: theme.colors.border,
                                    borderWidth: 0.5,
                                },
                            ]}
                        >
                            <EmojiPicker
                                onEmojiSelect={(emoji) => {
                                    onEmojiSelect(emoji);
                                    onDismiss();
                                }}
                            />
                        </View>
                    )}
                </View>
            </RNModal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        height: 380,
        borderRadius: radius.md,
        display: 'flex',
        flexDirection: 'column',
    },
    categoryBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        borderBottomWidth: 0.5,
        paddingHorizontal: spacing.sm,
    },
    categoryButton: {
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.xs,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
    },
    categoryButtonActive: {
        borderBottomColor: '#0F73FF',
    },
    searchWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: spacing.sm,
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.full,
        height: 38,
    },
    searchIcon: {
        marginRight: spacing.xs,
    },
    searchInput: {
        flex: 1,
        fontSize: fontSize.sm,
        paddingVertical: 0,
        height: '100%',
    },
    clearButton: {
        padding: spacing.xxs,
    },
    gridScroll: {
        flex: 1,
    },
    gridScrollContent: {
        paddingHorizontal: spacing.sm,
        paddingBottom: spacing.sm,
    },
    gridTitle: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
        textTransform: 'uppercase',
    },
    emojisGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xxs,
    },
    emojiButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.sm,
    },
    emojiText: {
        fontSize: 24,
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.lg,
        width: '100%',
    },
    previewBar: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 0.5,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
        height: 48,
    },
    previewEmoji: {
        fontSize: 24,
        marginRight: spacing.sm,
    },
    previewText: {
        flex: 1,
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        textTransform: 'capitalize',
    },
    popoverBackdrop: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    popoverContainer: {
        width: 360,
        height: 380,
        overflow: 'hidden',
        ...Platform.select({
            android: {
                elevation: 8,
            },
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.15,
                shadowRadius: 12,
            },
            web: {
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.15)',
            },
        }),
    },
});

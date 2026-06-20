import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
    Share,
    Platform,
    Linking,
    Modal,
    TextInput,
    Pressable,
    useWindowDimensions,
    Animated,
    PanResponder,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDebounce } from 'use-debounce';
import * as Clipboard from 'expo-clipboard';

import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { useSession } from '@/core/state/session';
import { Avatar, Icon } from '@/design/components/icons';
import { AppText, Spinner, useSnackbar } from '@/design/components';
import { extractPostId, getPostUrl } from '@/core/config';
import { useConversationsList } from '@/features/messages/hooks/useConversations';
import { chatApi } from '@/features/messages/api/chatApi';
import { useMutation } from '@tanstack/react-query';
import { useDragScroll } from '@/core/hooks/useDragScroll';

interface SendPostBottomSheetProps {
    visible: boolean;
    onDismiss: () => void;
    post: any;
}

export function SendPostBottomSheet({ visible, onDismiss, post }: SendPostBottomSheetProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
    const scaledFontSize = Math.round(fontSize.md * fontScaleMultiplier);
    const { width: windowWidth } = useWindowDimensions();
    const isMobile = windowWidth < 768;
    const { agent, session } = useSession();
    const { showSnackbar } = useSnackbar();

    const {
        ref: scrollViewRef,
        onMouseDown,
        onMouseUp,
        onMouseMove,
        onMouseLeave,
        cursor,
    } = useDragScroll(true);

    const translateY = React.useRef(new Animated.Value(0)).current;

    const panResponder = React.useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: (evt, gestureState) => {
                // Only handle vertical down swipes (dy > 5) on mobile
                return gestureState.dy > 5;
            },
            onPanResponderMove: (evt, gestureState) => {
                if (gestureState.dy > 0) {
                    translateY.setValue(gestureState.dy);
                }
            },
            onPanResponderRelease: (evt, gestureState) => {
                if (gestureState.dy > 120 || gestureState.vy > 0.5) {
                    Animated.timing(translateY, {
                        toValue: 600,
                        duration: 200,
                        useNativeDriver: true,
                    }).start(() => {
                        onDismiss();
                    });
                } else {
                    Animated.spring(translateY, {
                        toValue: 0,
                        tension: 50,
                        useNativeDriver: true,
                    }).start();
                }
            },
        })
    ).current;

    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedQuery] = useDebounce(searchQuery, 300);
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [loadingSearch, setLoadingSearch] = useState(false);

    const [suggestions, setSuggestions] = useState<any[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);

    const [sentUsers, setSentUsers] = useState<Set<string>>(new Set());
    const [sendingUsers, setSendingUsers] = useState<Set<string>>(new Set());

    // Fetch recent conversations for "recent contacts"
    const { data: conversationsData } = useConversationsList(10);

    // Extract recent contacts from conversation members
    const recentContacts = useMemo(() => {
        if (!conversationsData || !session?.did) return [];
        const contacts: any[] = [];
        const seenDids = new Set<string>();

        conversationsData.pages.forEach((page) => {
            page.convos.forEach((convo: any) => {
                convo.members.forEach((member: any) => {
                    if (member.did !== session.did && !seenDids.has(member.did)) {
                        seenDids.add(member.did);
                        contacts.push(member);
                    }
                });
            });
        });
        return contacts;
    }, [conversationsData, session?.did]);

    // Construct the post share URL
    const postUrl = useMemo(() => {
        if (!post) return '';
        const postId = extractPostId(post.uri);
        return getPostUrl(post.author.handle, postId);
    }, [post]);

    // Reset states when shown/hidden
    useEffect(() => {
        if (!visible) {
            setSearchQuery('');
            setSearchResults([]);
            setSentUsers(new Set());
            setSendingUsers(new Set());
        } else {
            translateY.setValue(0);
        }
    }, [visible]);

    // Fetch global suggested actors from AT Protocol
    useEffect(() => {
        if (!visible || !agent) return;

        async function fetchSuggestions() {
            setLoadingSuggestions(true);
            try {
                const res = await agent.app.bsky.actor.getSuggestions({
                    limit: 10,
                });
                setSuggestions(res.data.actors || []);
            } catch (err) {
                console.error('[SendPost] Failed to fetch suggestions:', err);
            } finally {
                setLoadingSuggestions(false);
            }
        }

        fetchSuggestions();
    }, [visible, agent]);

    // Search actors when query changes
    useEffect(() => {
        if (!visible || !agent || !debouncedQuery.trim()) {
            setSearchResults([]);
            return;
        }

        async function searchActors() {
            setLoadingSearch(true);
            try {
                const res = await agent!.app.bsky.actor.searchActorsTypeahead({
                    q: debouncedQuery,
                    limit: 10,
                });
                setSearchResults(res.data.actors || []);
            } catch (err) {
                console.error('[SendPost] Failed to search profiles:', err);
            } finally {
                setLoadingSearch(false);
            }
        }

        searchActors();
    }, [visible, debouncedQuery, agent]);

    // Translate vertical wheel scroll into horizontal scroll on Web
    useEffect(() => {
        if (Platform.OS !== 'web' || !visible) return;

        const container = scrollViewRef.current;
        if (!container) return;

        const handleWheel = (e: WheelEvent) => {
            if (e.deltaY !== 0) {
                e.preventDefault();
                container.scrollLeft += e.deltaY;
            }
        };

        container.addEventListener('wheel', handleWheel, { passive: false });

        return () => {
            container.removeEventListener('wheel', handleWheel);
        };
    }, [visible, scrollViewRef]);

    // Mutation to send post link via DM
    const sendPostMutation = useMutation({
        mutationFn: async ({ otherUserDid }: { otherUserDid: string }) => {
            if (!agent || !session?.did) throw new Error('Not authenticated');

            // Start loading state for this user
            setSendingUsers((prev) => {
                const next = new Set(prev);
                next.add(otherUserDid);
                return next;
            });

            // Get or create conversation for the two members
            const convoData = await chatApi.getConvoForMembers(agent, {
                members: [session.did, otherUserDid],
            });
            const convoId = convoData.convo.id;

            // Send message with post url
            await chatApi.sendMessage(agent, {
                convoId,
                text: postUrl,
            });

            return otherUserDid;
        },
        onSuccess: (targetUserDid) => {
            setSentUsers((prev) => {
                const next = new Set(prev);
                next.add(targetUserDid);
                return next;
            });
            setSendingUsers((prev) => {
                const next = new Set(prev);
                next.delete(targetUserDid);
                return next;
            });
            showSnackbar({ message: t('messages.sendSuccess', 'Link enviado com sucesso!') });
        },
        onError: (err, variables) => {
            console.error('[SendPost] Error sending DM:', err);
            setSendingUsers((prev) => {
                const next = new Set(prev);
                next.delete(variables.otherUserDid);
                return next;
            });
            showSnackbar({ message: t('common.error', 'Erro ao enviar mensagem. Tente novamente.') });
        },
    });

    const handleSendToUser = (userDid: string) => {
        if (sentUsers.has(userDid) || sendingUsers.has(userDid)) return;
        sendPostMutation.mutate({ otherUserDid: userDid });
    };

    // Third-party sharing actions
    const handleCopyLink = async () => {
        if (!postUrl) return;
        await Clipboard.setStringAsync(postUrl);
        showSnackbar({ message: t('common.copied', 'Copiado para a área de transferência') });
        onDismiss();
    };

    const handleWhatsAppShare = () => {
        const url = `whatsapp://send?text=${encodeURIComponent(postUrl)}`;
        const fallback = `https://wa.me/?text=${encodeURIComponent(postUrl)}`;
        Linking.openURL(url).catch(() => {
            Linking.openURL(fallback).catch((err) => {
                console.error('[SendPost] Failed to open WhatsApp:', err);
            });
        });
        onDismiss();
    };

    const handleFacebookShare = () => {
        const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(postUrl)}`;
        Linking.openURL(url).catch((err) => {
            console.error('[SendPost] Failed to open Facebook:', err);
        });
        onDismiss();
    };

    const handleThreadsShare = () => {
        const url = `https://threads.net/intent/post?text=${encodeURIComponent(postUrl)}`;
        Linking.openURL(url).catch((err) => {
            console.error('[SendPost] Failed to open Threads:', err);
        });
        onDismiss();
    };

    const handleNativeShare = () => {
        Share.share({
            message: postUrl,
            url: Platform.OS === 'ios' ? postUrl : undefined,
        }).catch((err) => {
            console.error('[SendPost] Native share error:', err);
        });
        onDismiss();
    };

    // Determine suggestion/search results list
    const isSearching = !!searchQuery.trim();
    const contactsToShow = useMemo(() => {
        if (isSearching) return searchResults;

        // Remove duplicates between recents and suggestions
        const combined = [...recentContacts];
        const seenDids = new Set(recentContacts.map(c => c.did));

        suggestions.forEach((actor) => {
            if (!seenDids.has(actor.did)) {
                combined.push(actor);
            }
        });

        return combined;
    }, [isSearching, searchResults, recentContacts, suggestions]);

    const isListLoading = isSearching ? loadingSearch : loadingSuggestions;

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType={isMobile ? 'slide' : 'fade'}
            onRequestClose={onDismiss}
        >
            <View
                style={[
                    styles.backdrop,
                    {
                        justifyContent: isMobile ? 'flex-end' : 'center',
                        alignItems: isMobile ? 'stretch' : 'center',
                    },
                ]}
            >
                <Pressable
                    style={styles.dismissPressable}
                    onPress={onDismiss}
                    accessibilityLabel={t('common.close', 'Fechar')}
                    accessibilityRole="button"
                />

                <Animated.View
                    style={[
                        styles.sheetContainer,
                        {
                            backgroundColor: theme.colors.background,
                            width: isMobile ? '100%' : '90%',
                            maxWidth: isMobile ? '100%' : 500,
                            borderTopLeftRadius: radius.lg,
                            borderTopRightRadius: radius.lg,
                            borderBottomLeftRadius: isMobile ? 0 : radius.lg,
                            borderBottomRightRadius: isMobile ? 0 : radius.lg,
                            overflow: 'hidden',
                            transform: [{ translateY }],
                        },
                    ]}
                >
                    {/* Header Gesture Area for Mobile Drag Down */}
                    <View {...(isMobile ? panResponder.panHandlers : {})}>
                        {/* Drag Handle Indicator for Mobile */}
                        {isMobile && (
                            <View style={[styles.dragHandle, { backgroundColor: theme.colors.border }]} />
                        )}

                        {/* Title */}
                        <View style={styles.header}>
                            <AppText
                                variant="h3"
                                style={[styles.title, { color: theme.colors.textPrimary }]}
                                accessibilityRole="header"
                            >
                                {t('common.send', 'Enviar')}
                            </AppText>
                            {!isMobile && (
                                <TouchableOpacity
                                    onPress={onDismiss}
                                    accessibilityLabel={t('common.close', 'Fechar')}
                                    accessibilityRole="button"
                                    style={styles.closeButton}
                                >
                                    <Icon name="dismiss" size={20} color={theme.colors.textSecondary} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    {/* Search Input */}
                    <View style={[styles.searchContainer, { backgroundColor: theme.colors.surface }]}>
                        <Icon name="search" size={18} color={theme.colors.textSecondary} style={styles.searchIcon} />
                        <TextInput
                            style={[
                                styles.searchInput,
                                {
                                    color: theme.colors.textPrimary,
                                    fontSize: scaledFontSize,
                                },
                            ]}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            placeholder={t('common.search', 'Pesquisar')}
                            placeholderTextColor={theme.colors.textSecondary}
                            autoCorrect={false}
                            autoCapitalize="none"
                            returnKeyType="search"
                            accessibilityLabel={t('common.search', 'Pesquisar')}
                            accessibilityRole="search"
                            allowFontScaling={false}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity
                                onPress={() => setSearchQuery('')}
                                accessibilityLabel={t('common.clearSearch', 'Limpar pesquisa')}
                                accessibilityRole="button"
                            >
                                <Icon name="dismiss" size={16} color={theme.colors.textSecondary} />
                            </TouchableOpacity>
                        )}
                    </View>



                    {/* Profiles Horizontal Row */}
                    <View
                        style={[
                            styles.contactsSection,
                            Platform.OS === 'web' ? { cursor } as any : undefined
                        ]}
                        // @ts-ignore - web only events
                        onMouseDown={onMouseDown}
                        onMouseUp={onMouseUp}
                        onMouseMove={onMouseMove}
                        onMouseLeave={onMouseLeave}
                    >
                        {isListLoading && contactsToShow.length === 0 ? (
                            <View style={styles.centerContainer}>
                                <Spinner size="small" />
                            </View>
                        ) : contactsToShow.length === 0 ? (
                            <View style={styles.centerContainer}>
                                <AppText color={theme.colors.textSecondary}>
                                    {isSearching
                                        ? t('search.noResultsFound', 'Nenhum perfil encontrado')
                                        : t('messages.noSuggestions', 'Nenhuma sugestão encontrada')}
                                </AppText>
                            </View>
                        ) : (
                            <ScrollView
                                ref={scrollViewRef}
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.horizontalScrollContent}
                            >
                                {contactsToShow.map((item) => {
                                    const isSent = sentUsers.has(item.did);
                                    const isSending = sendingUsers.has(item.did);

                                    return (
                                        <TouchableOpacity
                                            key={item.did}
                                            style={styles.contactItem}
                                            onPress={() => handleSendToUser(item.did)}
                                            activeOpacity={0.7}
                                            accessibilityLabel={
                                                isSent
                                                    ? `${item.displayName || item.handle}, ${t('messages.sentText', 'Enviado!')}`
                                                    : isSending
                                                    ? `${item.displayName || item.handle}, ${t('common.sending', 'Enviando...')}`
                                                    : t('messages.sendToUser', `Enviar para ${item.displayName || item.handle}`)
                                            }
                                            accessibilityRole="button"
                                        >
                                            <View style={styles.avatarWrapper}>
                                                <Avatar uri={item.avatar} size={64} />

                                                {/* Sending Spinner */}
                                                {isSending && (
                                                    <View style={[styles.spinnerOverlay, { backgroundColor: 'rgba(0,0,0,0.4)' }]}>
                                                        <Spinner size="small" />
                                                    </View>
                                                )}

                                                {/* Sent Checkmark Badge */}
                                                {isSent && (
                                                    <View style={[styles.checkmarkBadge, { backgroundColor: theme.colors.primary }]}>
                                                        <Icon name="checkmark" size={12} color="white" />
                                                    </View>
                                                )}
                                            </View>

                                            <AppText
                                                variant="body"
                                                numberOfLines={2}
                                                style={[styles.usernameText, { color: theme.colors.textPrimary }]}
                                            >
                                                {item.displayName || item.handle}
                                            </AppText>

                                            {isSent && (
                                                <AppText
                                                    style={[
                                                        styles.handleText,
                                                        {
                                                            color: theme.colors.primary,
                                                            fontWeight: 'bold',
                                                        },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {t('messages.sentText', 'Enviado!')}
                                                </AppText>
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        )}
                    </View>

                    <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

                    {/* Bottom Share Platforms Row */}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.shareRowContent}
                        style={styles.shareRow}
                    >
                        {/* Native Share / Mais */}
                        <TouchableOpacity
                            style={styles.shareItem}
                            onPress={handleNativeShare}
                            accessibilityLabel={t('common.more', 'Mais')}
                            accessibilityRole="button"
                        >
                            <View style={[styles.shareIconOuter, { backgroundColor: theme.colors.surface }]}>
                                <Icon name="share" size={24} color={theme.colors.textPrimary} />
                            </View>
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                {t('common.more', 'Mais')}
                            </AppText>
                        </TouchableOpacity>

                        {/* WhatsApp */}
                        <TouchableOpacity
                            style={styles.shareItem}
                            onPress={handleWhatsAppShare}
                            accessibilityLabel="WhatsApp"
                            accessibilityRole="button"
                        >
                            <View style={[styles.shareIconOuter, { backgroundColor: theme.colors.surface }]}>
                                <Icon name="whatsapp" size={24} color="#2ECC71" />
                            </View>
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                WhatsApp
                            </AppText>
                        </TouchableOpacity>

                        {/* Facebook */}
                        <TouchableOpacity
                            style={styles.shareItem}
                            onPress={handleFacebookShare}
                            accessibilityLabel="Facebook"
                            accessibilityRole="button"
                        >
                            <View style={[styles.shareIconOuter, { backgroundColor: theme.colors.surface }]}>
                                <Icon name="facebook" size={24} color="#3498DB" />
                            </View>
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                Facebook
                            </AppText>
                        </TouchableOpacity>

                        {/* Threads */}
                        <TouchableOpacity
                            style={styles.shareItem}
                            onPress={handleThreadsShare}
                            accessibilityLabel="Threads"
                            accessibilityRole="button"
                        >
                            <View style={[styles.shareIconOuter, { backgroundColor: theme.colors.surface }]}>
                                <Icon name="threads" size={24} color={theme.colors.textPrimary} />
                            </View>
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                Threads
                            </AppText>
                        </TouchableOpacity>

                        {/* Copy Link */}
                        <TouchableOpacity
                            style={styles.shareItem}
                            onPress={handleCopyLink}
                            accessibilityLabel={t('post.copyLink', 'Copiar link')}
                            accessibilityRole="button"
                        >
                            <View style={[styles.shareIconOuter, { backgroundColor: theme.colors.surface }]}>
                                <Icon name="link" size={24} color={theme.colors.textPrimary} />
                            </View>
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                {t('post.copyLink', 'Copiar link')}
                            </AppText>
                        </TouchableOpacity>
                    </ScrollView>
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    dismissPressable: {
        ...StyleSheet.absoluteFillObject,
    },
    sheetContainer: {
        paddingTop: spacing.xs,
    },
    dragHandle: {
        width: 36,
        height: 4,
        borderRadius: radius.sm,
        alignSelf: 'center',
        marginBottom: spacing.sm,
        marginTop: spacing.xxs,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.sm,
        paddingBottom: spacing.sm,
        position: 'relative',
    },
    title: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        textAlign: 'center',
    },
    closeButton: {
        position: 'absolute',
        right: spacing.sm,
        top: 0,
        padding: spacing.xxs,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radius.full,
        paddingHorizontal: spacing.sm,
        marginHorizontal: spacing.sm,
        height: 44,
        marginBottom: spacing.xs,
    },
    searchIcon: {
        marginRight: spacing.xs,
    },
    searchInput: {
        flex: 1,
        fontSize: fontSize.md,
        height: '100%',
        padding: 0,
    },
    banner: {
        flexDirection: 'row',
        borderRadius: radius.md,
        padding: spacing.xs,
        marginHorizontal: spacing.sm,
        marginBottom: spacing.sm,
        alignItems: 'center',
    },
    bannerText: {
        flex: 1,
        fontSize: fontSize.xs,
        lineHeight: 16,
    },
    bannerClose: {
        padding: spacing.xxs,
        marginLeft: spacing.xs,
    },
    contactsSection: {
        height: 130,
        justifyContent: 'center',
    },
    horizontalScrollContent: {
        paddingHorizontal: spacing.sm,
        alignItems: 'flex-start',
        paddingTop: spacing.xs,
    },
    centerContainer: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    contactItem: {
        width: 80,
        alignItems: 'center',
        marginRight: spacing.xs,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: spacing.xxs,
    },
    spinnerOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkmarkBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'white',
    },
    usernameText: {
        textAlign: 'center',
        width: '100%',
    },
    handleText: {
        fontSize: fontSize.xxs,
        textAlign: 'center',
        width: '100%',
    },
    divider: {
        height: 1,
        marginHorizontal: spacing.sm,
        marginVertical: spacing.sm,
    },
    shareRow: {
        marginBottom: spacing.md,
    },
    shareRowContent: {
        paddingHorizontal: spacing.sm,
        alignItems: 'center',
        height: 80,
    },
    shareItem: {
        alignItems: 'center',
        marginRight: spacing.sm,
        width: 72,
    },
    shareIconOuter: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.xxs,
        ...Platform.select({
            web: {
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            },
            default: {
                elevation: 1,
            },
        }),
    },
});

import React, { useMemo, useCallback, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, LayoutAnimation, Platform, UIManager, ActivityIndicator } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components/typography/AppText';
import { Icon } from '@/design/components/icons/Icon';
import { spacing } from '@/design/tokens/spacing';
import { useTranslation } from 'react-i18next';
import { ReplyItem } from './ReplyItem';
import { ThreadViewPost, UseReplyThreadResult } from '../hooks/useReplyThread';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface TopLevelReplyProps extends UseReplyThreadResult {
    reply: ThreadViewPost;
    postAuthorDid?: string;
    onReplyPress?: (reply: ThreadViewPost) => void;
    onProfilePress?: (handle: string) => void;
}

/**
 * TopLevelReply - A top-level comment with expandable replies
 */
export const TopLevelReply = React.memo(function TopLevelReply({
    reply,
    postAuthorDid,
    onReplyPress,
    onProfilePress,
    isExpanded,
    toggleExpand,
    isLoading,
    loadReplies,
    hasChildren,
    getChildrenCount,
    replyCache,
}: TopLevelReplyProps) {
    const theme = useTheme();
    const { t } = useTranslation();
    const replyUri = reply.post?.uri;
    const expanded = isExpanded(replyUri);
    const loading = isLoading(replyUri);
    const childCount = getChildrenCount(reply);
    const showExpandButton = hasChildren(reply) && childCount > 0;

    // Pagination for nested replies
    const INITIAL_CHILD_LIMIT = 5;
    const [visibleChildrenCount, setVisibleChildrenCount] = useState(INITIAL_CHILD_LIMIT);

    // Get children from cache or reply object
    const children = useMemo(() => {
        if (replyCache.has(replyUri)) {
            return replyCache.get(replyUri) || [];
        }
        return reply.replies || [];
    }, [replyCache, replyUri, reply.replies]);

    const visibleChildren = useMemo(() => {
        return children.slice(0, visibleChildrenCount);
    }, [children, visibleChildrenCount]);

    const hasMoreChildren = children.length > visibleChildrenCount;

    /**
     * Handle expand/collapse with animation
     */
    const handleToggleExpand = useCallback(async () => {
        if (loading) return;

        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

        // If expanding and no cached children, load them
        if (!expanded && !replyCache.has(replyUri) && (!reply.replies || reply.replies.length === 0)) {
            await loadReplies(replyUri);
        }

        toggleExpand(replyUri);
    }, [expanded, loading, replyUri, replyCache, reply.replies, loadReplies, toggleExpand]);

    const handleShowMore = useCallback(() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setVisibleChildrenCount(prev => prev + 5);
    }, []);

    const handleReplyPress = useCallback(() => {
        onReplyPress?.(reply);
    }, [reply, onReplyPress]);

    const handleProfilePress = useCallback(() => {
        onProfilePress?.(reply.post.author.handle);
    }, [reply.post.author.handle, onProfilePress]);

    // Reset visible count when collapsed (optional, but keeps UI clean)
    React.useEffect(() => {
        if (!expanded) {
            setVisibleChildrenCount(INITIAL_CHILD_LIMIT);
        }
    }, [expanded]);

    return (
        <View style={styles.topLevelContainer}>
            {/* Top-level reply */}
            <ReplyItem
                reply={reply}
                postAuthorDid={postAuthorDid}
                depth={0}
                onReplyPress={handleReplyPress}
                onProfilePress={handleProfilePress}
            />

            {/* "View X replies" button */}
            {showExpandButton && !expanded && (
                <TouchableOpacity
                    onPress={handleToggleExpand}
                    style={styles.expandButton}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${childCount} replies`}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color={theme.colors.textPrimary} />
                    ) : (
                        <>
                            <View style={[styles.expandLine, { backgroundColor: theme.colors.textPrimary }]} />
                            <AppText variant="caption" style={{ color: theme.colors.textPrimary, fontWeight: '500' }}>
                                {t('post.viewReplies', { count: childCount, defaultValue: `View ${childCount} replies` })}
                            </AppText>
                            <Icon
                                name="chevron-down"
                                size={14}
                                color={theme.colors.textPrimary}
                            />
                        </>
                    )}
                </TouchableOpacity>
            )}

            {/* "Hide" button when expanded */}
            {showExpandButton && expanded && (
                <TouchableOpacity
                    onPress={handleToggleExpand}
                    style={styles.expandButton}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Hide replies"
                >
                    <View style={[styles.expandLine, { backgroundColor: theme.colors.border }]} />
                    <AppText variant="caption" style={{ color: theme.colors.textPrimary, fontWeight: '500' }}>
                        {t('post.hide', 'Hide')}
                    </AppText>
                    <Icon
                        name="chevron-up"
                        size={14}
                        color={theme.colors.textPrimary}
                    />
                </TouchableOpacity>
            )}

            {/* Child replies (indented) - only 1 level deep */}
            {expanded && children.length > 0 && (
                <View style={styles.childrenContainer}>
                    {visibleChildren.map((child) => {
                        if (!child.post) return null;
                        return (
                            <ReplyItem
                                key={child.post.uri}
                                reply={child}
                                postAuthorDid={postAuthorDid}
                                depth={1}
                                replyToAuthor={reply.post.author.handle}
                                onReplyPress={() => onReplyPress?.(child)}
                                onProfilePress={() => onProfilePress?.(child.post.author.handle)}
                            />
                        );
                    })}

                    {/* View More Nested Button */}
                    {hasMoreChildren && (
                        <TouchableOpacity
                            onPress={handleShowMore}
                            style={[styles.expandButton, { marginLeft: 0 }]} // Reuse style but adjust spacing if needed
                            activeOpacity={0.7}
                        >
                            <View style={[styles.expandLine, { width: 10, backgroundColor: theme.colors.textPrimary }]} />
                            <AppText variant="caption" style={{ color: theme.colors.textPrimary, fontWeight: '500' }}>
                                {t('post.viewMoreReplies', 'View more replies')}
                            </AppText>
                        </TouchableOpacity>
                    )}
                </View>
            )}
        </View>
    );
});

const styles = StyleSheet.create({
    topLevelContainer: {
        // No special styling needed
    },
    childrenContainer: {
        marginLeft: spacing.lg + spacing.sm, // Indent child replies (avatar width + gap)
    },
    expandButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.xs,
        paddingLeft: spacing.sm + 32 + spacing.sm, // Align with text content
        gap: spacing.xs,
    },
    expandLine: {
        width: 20,
        height: 1,
    },
});

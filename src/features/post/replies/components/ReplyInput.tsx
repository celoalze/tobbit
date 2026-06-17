import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { IconButton, TextField } from '@/design/components';
import { useTheme } from '@/design/theme';
import { formatNumber } from '@/core/utils';
import { Stack, Row } from '@/design/components';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

interface ReplyInputProps {
    onReplyPress?: () => void;
    onLikePress?: () => void;
    onRepostPress?: () => void;
    onSavePress?: () => void;
    onSharePress?: () => void;
    likeCount?: number;
    replyCount?: number;
    repostCount?: number;
    saveCount?: number;
    isLiked?: boolean;
    isReposted?: boolean;
    isSaved?: boolean;
    value?: string;
    onChangeText?: (text: string) => void;
    onSubmit?: () => void;
}

export function ReplyInput({
    onReplyPress,
    onLikePress,
    onRepostPress,
    onSavePress,
    onSharePress,
    likeCount = 0,
    replyCount = 0,
    repostCount = 0,
    saveCount = 0,
    isLiked = false,
    isReposted = false,
    isSaved = false,
    value,
    onChangeText,
    onSubmit,
}: ReplyInputProps) {
    const theme = useTheme();
    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
    const inputFontSize = Math.round(fontSize.md * fontScaleMultiplier);

    const showActions = !!onLikePress || !!onSavePress || !!onRepostPress || !!onSharePress;

    return (
        <Stack
            style={{
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                borderTopWidth: StyleSheet.hairlineWidth,
                paddingBottom: spacing.lg,
                backgroundColor: theme.colors.background,
                borderTopColor: theme.colors.border,
            }}
            gap="sm"
        >
            {/* Top Input Area */}
            <Row
                align="center"
                justify="space-between"
                style={{
                    backgroundColor: theme.colors.surface,
                    height: 48,
                    borderRadius: 48,
                    paddingHorizontal: spacing.xs,
                }}
            >
                <TextField
                    value={value}
                    onChangeText={onChangeText}
                    onSubmitEditing={onSubmit}
                    returnKeyType="send"
                    placeholder="What do you think?"
                    placeholderTextColor={theme.colors.textSecondary}
                    variant="filled"
                    containerStyle={{ flex: 1 }}
                    fieldStyle={{
                        backgroundColor: 'transparent',
                        borderWidth: 0,
                        borderRadius: 48,
                        paddingVertical: 0,
                        paddingHorizontal: 0,
                    }}
                    inputStyle={{
                        flex: 1,
                        fontSize: inputFontSize,
                        lineHeight: Math.round(inputFontSize * 1.4),
                        height: '100%',
                        color: theme.colors.textPrimary,
                    }}
                />
            </Row>
        </Stack>
    );
}


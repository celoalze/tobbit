
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText, Row } from '@/design/components';
import { Avatar, Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { spacing } from '@/design/tokens/spacing';
import { useRouter } from 'expo-router';

interface PostContextLineProps {
    type: 'reply' | 'quote' | 'repost';
    author: {
        displayName?: string;
        handle: string;
        avatar?: string;
    };
    text?: string;
    uri?: string; // URI of the parent post or quoted post to navigate to
}

export const PostContextLine = ({ type, author, text, uri }: PostContextLineProps) => {
    const theme = useTheme();
    const router = useRouter();

    let iconName: IconName;
    switch (type) {
        case 'reply': iconName = 'arrow-reply'; break;
        case 'quote': iconName = 'quote'; break;
        case 'repost': iconName = 'arrow-repeat-all'; break;
    }

    const handlePress = () => {
        if (uri) {
            router.push(`/post/${encodeURIComponent(uri)}`);
        } else if (type === 'repost') {
            router.push(`/profile/${author.handle}`);
        }
    };

    const displayName = author.displayName || author.handle;

    return (
        <TouchableOpacity onPress={handlePress} activeOpacity={0.8} style={{ paddingVertical: spacing.xs, marginVertical: spacing.xs, borderLeftColor: theme.colors.primary, borderLeftWidth: 2 }}>
            <Row align="center" gap="xs">
                <View style={{
                    width: 20,
                    alignItems: 'flex-end', // Align icon to the right of this small slot to point at avatar
                    justifyContent: 'center'
                }}>
                    <Icon
                        name={iconName}
                        size={12}
                        color={theme.colors.textSecondary}
                    />
                </View>

                <Avatar uri={author.avatar} size={16} />

                <AppText
                    variant="caption"
                    style={{ flex: 1, color: theme.colors.textSecondary }}
                    numberOfLines={1}
                >
                    <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                        {displayName}
                    </AppText>
                    {text && type !== 'repost' && (
                        <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                            {`: ${text}`}
                        </AppText>
                    )}
                </AppText>
            </Row>
        </TouchableOpacity>
    );
};

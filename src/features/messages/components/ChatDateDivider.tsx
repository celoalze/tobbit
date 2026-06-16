import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { AppText } from '@/design/components';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { formatChatDividerDate } from '@/core/utils/format';

interface ChatDateDividerProps {
    date: string;
}

export function ChatDateDivider({ date }: ChatDateDividerProps) {
    const theme = useTheme();
    const { width } = useWindowDimensions();
    const isDesktop = width > 768;

    const formattedDate = formatChatDividerDate(date);

    return (
        <View
            style={[
                styles.container,
                {
                    maxWidth: isDesktop ? 600 : undefined,
                },
            ]}
            accessibilityRole="text"
            accessibilityLabel={formattedDate}
        >
            <AppText
                variant="captionMuted"
                style={styles.text}
            >
                {formattedDate}
            </AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.sm,
        width: '100%',
        alignSelf: 'center',
        transform: [{ scaleY: -1 }],
    },
    text: {
        fontSize: fontSize.xs,
        fontWeight: '500',
    },
});

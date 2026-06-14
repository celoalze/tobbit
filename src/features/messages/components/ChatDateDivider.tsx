import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { AppText } from '@/design/components';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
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
            <View style={[styles.line, { backgroundColor: theme.colors.border }]} />
            <AppText
                variant="captionMuted"
                style={styles.text}
            >
                {formattedDate}
            </AppText>
            <View style={[styles.line, { backgroundColor: theme.colors.border }]} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.sm,
        width: '100%',
        alignSelf: 'center',
        transform: [{ scaleY: -1 }], // Invert back since FlashList is inverted
    },
    line: {
        flex: 1,
        height: 1,
    },
    text: {
        marginHorizontal: spacing.sm,
        fontSize: 11,
    },
});

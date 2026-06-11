// BottomSheet - Reusable Material Design 3 Slide-Up Bottom Sheet component for Mobile
import React from 'react';
import {
    View,
    Modal as RNModal,
    StyleSheet,
    Pressable,
    TouchableOpacity,
    Platform,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components/typography/AppText';
import { Icon } from '@/design/components/icons/Icon';
import { IconName } from '@/design/tokens/iconography';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface BottomSheetItemProps {
    title: string;
    onPress: () => void;
    icon?: IconName;
    color?: string;
}

export interface BottomSheetProps {
    visible: boolean;
    onDismiss: () => void;
    title?: string;
    children: React.ReactNode;
}

export function BottomSheetItem({ title, onPress, icon, color }: BottomSheetItemProps) {
    const theme = useTheme();
    const itemColor = color || theme.colors.textPrimary;

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            style={styles.itemContainer}
            accessibilityRole="button"
            accessibilityLabel={title}
        >
            {icon && (
                <Icon
                    name={icon}
                    size={20}
                    color={itemColor}
                    style={styles.itemIcon}
                />
            )}
            <AppText style={[styles.itemText, { color: itemColor }]}>
                {title}
            </AppText>
        </TouchableOpacity>
    );
}

export function BottomSheet({ visible, onDismiss, title, children }: BottomSheetProps) {
    const theme = useTheme();
    const insets = useSafeAreaInsets();

    if (Platform.OS === 'web') {
        return null; // Bottom sheets are only rendered on mobile
    }

    return (
        <RNModal
            visible={visible}
            transparent={true}
            animationType="slide"
            onRequestClose={onDismiss}
            supportedOrientations={['portrait', 'landscape']}
        >
            <View style={styles.backdrop}>
                <Pressable style={styles.dismissPressable} onPress={onDismiss} />
                <View
                    style={[
                        styles.sheetContainer,
                        {
                            backgroundColor: theme.colors.background,
                            paddingBottom: Math.max(insets.bottom, spacing.md),
                        },
                    ]}
                >
                    {/* Drag Handle Indicator */}
                    <View style={[styles.dragHandle, { backgroundColor: theme.colors.border }]} />

                    {title && (
                        <AppText style={[styles.title, { color: theme.colors.textSecondary }]}>
                            {title}
                        </AppText>
                    )}

                    <View style={styles.content}>
                        {children}
                    </View>
                </View>
            </View>
        </RNModal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    dismissPressable: {
        ...StyleSheet.absoluteFillObject,
    },
    sheetContainer: {
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        paddingTop: spacing.xs,
        paddingHorizontal: spacing.sm,
    },
    dragHandle: {
        width: 36,
        height: 4,
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: spacing.xs,
        marginTop: spacing.xxs,
    },
    title: {
        fontSize: fontSize.sm,
        textAlign: 'center',
        marginVertical: spacing.xs,
        fontWeight: '500',
    },
    content: {
        marginTop: spacing.xs,
    },
    itemContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.xs,
    },
    itemIcon: {
        marginRight: spacing.sm,
    },
    itemText: {
        fontSize: fontSize.md,
        fontWeight: '500',
        flex: 1,
    },
});

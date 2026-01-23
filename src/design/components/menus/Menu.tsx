// Menu - Cross-platform dropdown menu component
// Replaces Paper's Menu

import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Modal as RNModal,
    StyleSheet,
    Pressable,
    ViewStyle,
    Dimensions,
    Platform,
    I18nManager,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';
import { TouchableRipple } from '../buttons/TouchableRipple';
import { Icon } from '../icons/Icon';
import { IconName } from '@/design/tokens/iconography';
import { fontSize } from '@/design/tokens/typography';

export interface MenuItemProps {
    title: string;
    onPress: () => void;
    leadingIcon?: IconName;
    trailingIcon?: IconName;
    disabled?: boolean;
}

export interface MenuProps {
    visible: boolean;
    onDismiss: () => void;
    anchor: React.ReactNode;
    children: React.ReactNode;
    anchorPosition?: 'top' | 'bottom';
    style?: ViewStyle;
}

export function MenuItem({
    title,
    onPress,
    leadingIcon,
    trailingIcon,
    disabled = false,
}: MenuItemProps) {
    const theme = useTheme();

    return (
        <TouchableRipple
            onPress={onPress}
            disabled={disabled}
            style={[
                styles.menuItem,
                disabled && styles.disabled,
                Platform.OS === 'web' && { cursor: 'pointer' } as any, // Web-specific cursor
            ]}
        >
            <>
                {leadingIcon && (
                    <Icon
                        name={leadingIcon}
                        size={20}
                        color={theme.colors.textPrimary}
                        style={styles.leadingIcon}
                    />
                )}
                <AppText variant="body" style={styles.menuItemText}>
                    {title}
                </AppText>
                {trailingIcon && (
                    <Icon
                        name={trailingIcon}
                        size={20}
                        color={theme.colors.textSecondary}
                    />
                )}
            </>
        </TouchableRipple>
    );
}

export function Menu({
    visible,
    onDismiss,
    anchor,
    children,
    style,
}: MenuProps) {
    const theme = useTheme();
    const anchorRef = useRef<View>(null);
    const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);

    useEffect(() => {
        if (visible && anchorRef.current) {
            // Measure the anchor position on screen
            anchorRef.current.measure((x, y, width, height, pageX, pageY) => {
                const windowWidth = Dimensions.get('window').width;
                // Calculate position: default to bottom-right alignment relative to anchor
                // Position below the anchor
                const top = pageY + height;
                // Align right edge of menu with right edge of anchor (approximate or just stick to right side)
                // Using right helps with RTL and if it's on the right side of screen
                const right = windowWidth - pageX - width;

                setMenuPosition({ top, right });
            });
        }
    }, [visible]);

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
                supportedOrientations={['portrait', 'landscape']} // iOS requirement for rotation
            >
                <Pressable
                    style={styles.backdrop}
                    onPress={onDismiss}
                    accessibilityRole="button"
                    accessibilityLabel="Close menu"
                >
                    {menuPosition && (
                        <View
                            style={[
                                styles.menuContainer,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderRadius: theme.radius.md,
                                    position: 'absolute',
                                    top: menuPosition.top,
                                    right: menuPosition.right, // Align to right
                                },
                                style,
                            ]}
                            // Stop propagation of clicks inside the menu to the backdrop
                            onStartShouldSetResponder={() => true}
                        >
                            {children}
                        </View>
                    )}
                </Pressable>
            </RNModal>
        </View>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        // Removed centering alignment to allow absolute positioning
        backgroundColor: 'transparent',
    },
    menuContainer: {
        minWidth: 200,
        maxWidth: 280,
        overflow: 'hidden',
        marginRight: 8,
        paddingVertical: 8,
        ...Platform.select({
            android: {
                elevation: 0,
            },
            ios: {
                shadowColor: '#000', // iOS shadow
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0,
                shadowRadius: 0,
            },
            web: {
                boxShadow: '0px 0px 0px rgba(0, 0, 0, 0.0)', // Web shadow fallback
            },
        }),
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    menuItemText: {
        flex: 1,
        fontSize: fontSize.md,
    },
    leadingIcon: {
        marginRight: 12,
    },
    disabled: {
        opacity: 0.5,
    },
});

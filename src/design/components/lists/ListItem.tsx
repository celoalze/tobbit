// ListItem - Cross-platform list item component
// Replaces Paper's List.Item

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';
import { Icon } from '../icons/Icon';
import { TouchableRipple } from '../buttons/TouchableRipple';
import { IconName } from '@/design/tokens/iconography';

export interface ListItemProps {
    title: React.ReactNode;
    description?: React.ReactNode;
    left?: React.ReactNode | ((props: { color: string; size: number }) => React.ReactNode);
    right?: React.ReactNode | ((props: { color: string; size: number }) => React.ReactNode);
    leftIcon?: IconName;
    rightIcon?: IconName;
    onPress?: () => void;
    disabled?: boolean;
    style?: ViewStyle;
    titleNumberOfLines?: number;
    descriptionNumberOfLines?: number;
}

export function ListItem({
    title,
    description,
    left,
    right,
    leftIcon,
    rightIcon,
    onPress,
    disabled = false,
    style,
    titleNumberOfLines = 1,
    descriptionNumberOfLines = 2,
}: ListItemProps) {
    const theme = useTheme();

    const iconColor = theme.colors.textSecondary;
    const iconSize = 24;

    const renderLeft = () => {
        if (left) {
            return typeof left === 'function' ? left({ color: iconColor, size: iconSize }) : left;
        }
        if (leftIcon) {
            return <Icon name={leftIcon} size={iconSize} color={iconColor} />;
        }
        return null;
    };

    const renderRight = () => {
        if (right) {
            return typeof right === 'function' ? right({ color: iconColor, size: iconSize }) : right;
        }
        if (rightIcon) {
            return <Icon name={rightIcon} size={iconSize} color={iconColor} />;
        }
        return null;
    };

    const content = (
        <View style={[styles.container, style]}>
            {(left || leftIcon) && <View style={styles.left}>{renderLeft()}</View>}
            <View style={styles.content}>
                {typeof title === 'string' ? (
                    <AppText variant="body" numberOfLines={titleNumberOfLines}>
                        {title}
                    </AppText>
                ) : (
                    title
                )}
                {description && (
                    typeof description === 'string' ? (
                        <AppText variant="captionMuted" numberOfLines={descriptionNumberOfLines}>
                            {description}
                        </AppText>
                    ) : (
                        description
                    )
                )}
            </View>
            {(right || rightIcon) && <View style={styles.right}>{renderRight()}</View>}
        </View>
    );

    if (onPress) {
        return (
            <TouchableRipple onPress={onPress} disabled={disabled}>
                {content}
            </TouchableRipple>
        );
    }

    return content;
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 16,
        minHeight: 56,
    },
    left: {
        marginRight: 16,
    },
    content: {
        flex: 1,
    },
    right: {
        marginLeft: 16,
    },
});

import React from 'react';
import { View, StyleSheet, TextStyle, ViewStyle, StyleProp } from 'react-native';
import { Image, ImageSource, ImageStyle } from 'expo-image';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { IconName } from '@/design/tokens/iconography';
import { AppText } from '@/design/components/typography/AppText';
import { Icon, IconProps, Avatar } from '@/design/components/icons';
import { Switch } from '@/design/components/switches';
import { TouchableRipple } from '@/design/components/buttons/TouchableRipple';
import { Section, SectionProps } from './Section';

// --- Interfaces ---

export interface ListSubheaderProps {
    children: React.ReactNode;
    style?: StyleProp<TextStyle>;
}

export interface ListIconProps extends Omit<IconProps, 'size'> {
    size?: number;
}

export interface ListAvatarProps {
    src?: string;
    name?: string;
    size?: number;
}

export interface ListImageProps {
    source: ImageSource;
    style?: StyleProp<ImageStyle>;
    contentFit?: 'cover' | 'contain';
    size?: 'sm' | 'md' | 'lg' | number;
    variant?: 'square' | 'rounded' | 'circle';
}

export interface ListItemProps {
    title: React.ReactNode;
    description?: React.ReactNode;
    left?: React.ReactNode | ((props: { color: string; size: number }) => React.ReactNode);
    right?: React.ReactNode | ((props: { color: string; size: number }) => React.ReactNode);
    leftIcon?: IconName;
    rightIcon?: IconName;
    bottom?: React.ReactNode; // M3: Content below the text
    align?: 'center' | 'flex-start' | 'flex-end'; // M3: Vertical alignment
    onPress?: () => void;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
    titleNumberOfLines?: number;
    descriptionNumberOfLines?: number;
}


// --- Components ---

const Subheader = ({ children, style }: ListSubheaderProps) => {
    const theme = useTheme();
    return (
        <AppText
            variant="caption"
            style={[{
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
                color: theme.colors.textSecondary,
                fontWeight: '500',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
            }, style]}
        >
            {children}
        </AppText>
    );
};

// Wrapper for usage in Left/Right slots of ListItem
const ListIcon = ({ size = 24, ...props }: ListIconProps) => {
    const theme = useTheme();
    return (
        <View style={styles.iconContainer}>
            <Icon color={props.color || theme.colors.textSecondary} size={size} name={props.name} style={props.style} />
        </View>
    );
};

const ListAvatar = ({ src, name, size = 48 }: ListAvatarProps) => { // Default to 48px to match InboxStatus/ProfileCard
    return (
        <Avatar uri={src} label={name} size={size} />
    );
};

const ListImage = ({
    source,
    style,
    contentFit = 'cover',
    size = 'md',
    variant = 'rounded'
}: ListImageProps) => {
    const recyclingKey = typeof (source as any)?.uri === 'string' ? (source as any).uri : undefined;

    let width = 56;
    let height = 56;

    if (typeof size === 'number') {
        width = size;
        height = size;
    } else {
        switch (size) {
            case 'sm': width = 40; height = 40; break;
            case 'md': width = 56; height = 56; break;
            case 'lg': width = 80; height = 80; break;
        }
    }

    let borderRadius = 0;
    switch (variant) {
        case 'rounded': borderRadius = 8; break;
        case 'circle': borderRadius = width / 2; break;
        case 'square': borderRadius = 0; break;
    }

    return (
        <Image
            source={source}
            style={[{ width, height, borderRadius }, style]}
            contentFit={contentFit}
            cachePolicy="memory-disk"
            recyclingKey={recyclingKey}
        />
    );
};

const ListSwitch = ({ value, onValueChange, disabled }: { value: boolean, onValueChange: (val: boolean) => void, disabled?: boolean }) => {
    return (
        <Switch value={value} onValueChange={onValueChange} disabled={disabled} />
    );
};

const ListItem = ({
    title,
    description,
    left,
    right,
    leftIcon,
    rightIcon,
    bottom,
    align = 'center',
    onPress,
    disabled = false,
    style,
    titleNumberOfLines = 1,
    descriptionNumberOfLines = 2,
}: ListItemProps) => {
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

    // Alignment adjustments
    // If aligning flex-start, add some top margin to icons so they align with the first text line.
    // Standard text line height is roughly ~20-24px.
    const alignmentStyle = {
        alignItems: align,
    };

    // Allow left/right containers to respect alignment. 
    // If top-aligned, we might want to push them down slightly depending on design.
    // For now, simple implementation.

    const content = (
        <View style={[styles.container, alignmentStyle, style]}>
            <View style={styles.topRow}>
                {(left || leftIcon) && <View style={[styles.left, align === 'flex-start' && styles.topAlignedIcon]}>{renderLeft()}</View>}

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
                            <AppText variant="captionMuted" numberOfLines={descriptionNumberOfLines} style={{ marginTop: 2 }}>
                                {description}
                            </AppText>
                        ) : (
                            description
                        )
                    )}
                    {bottom && (
                        <View style={{ marginTop: spacing.xxs }}>
                            {bottom}
                        </View>
                    )}
                </View>

                {(right || rightIcon) && <View style={[styles.right, align === 'flex-start' && styles.topAlignedIcon]}>{renderRight()}</View>}
            </View>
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
};

// --- Styles ---

const styles = StyleSheet.create({
    section: {
        paddingVertical: spacing.xs,
    },
    container: {
        paddingVertical: spacing.sm, // 16px matched to InboxStatus
        paddingHorizontal: spacing.sm, // 16px matched to InboxStatus
        minHeight: 56,
        justifyContent: 'center',
    },
    topRow: {
        flexDirection: 'row',
        width: '100%',
    },
    left: {
        marginRight: spacing.sm, // 16px matched to InboxStatus gap="sm"
        justifyContent: 'center',
    },
    content: {
        flex: 1,
        justifyContent: 'center',
    },
    right: {
        marginLeft: spacing.sm,
        justifyContent: 'center',
    },
    topAlignedIcon: {
        marginTop: 2,
    },
    iconContainer: {
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

// --- Exports ---

export const List = {
    Item: ListItem,
    Section,
    Subheader,
    Icon: ListIcon,
    Avatar: ListAvatar,
    Image: ListImage,
    Switch: ListSwitch,
};

// Export individual components
export {
    ListItem,
    Section as ListSection,
    Subheader as ListSubheader,
    ListIcon,
    ListAvatar,
    ListImage,
    ListSwitch,
};

export type { SectionProps };

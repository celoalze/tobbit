import React from 'react';
import { TouchableOpacity } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { formatNumber } from '@/core/utils/format';

export interface PostActionButtonProps {
    icon: IconName;
    count?: number;
    onPress?: () => void;
    isActive?: boolean;
    activeColor?: string;
    defaultColor?: string;
    accessibilityLabel?: string;
    accessibilityRole?: 'button' | 'image' | 'link' | 'none' | 'search' | 'text' | 'checkbox' | 'radio' | 'tab' | 'header';
}

export const PostActionButton = React.memo(({
    icon,
    count,
    onPress,
    isActive = false,
    activeColor,
    defaultColor,
    accessibilityLabel,
    accessibilityRole = 'button',
}: PostActionButtonProps) => {
    const theme = useTheme();
    const color = isActive ? (activeColor || theme.colors.primary) : (defaultColor || theme.colors.textPrimary);

    return (
        <TouchableOpacity
            onPress={onPress}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                padding: spacing.xs,
                minWidth: 44,
                minHeight: 44,
                justifyContent: 'center',
            }}
            accessibilityLabel={accessibilityLabel}
            accessibilityRole={accessibilityRole}
        >
            <Icon name={icon} size={20} color={color} />
            {count !== undefined && count > 0 && (
                <AppText variant="caption" style={{ color, fontSize: fontSize.xs }}>
                    {formatNumber(count)}
                </AppText>
            )}
        </TouchableOpacity>
    );
});

PostActionButton.displayName = 'PostActionButton';

import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle, TextStyle, StyleProp } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';

export interface RadioButtonProps {
    value: string;
    status: 'checked' | 'unchecked';
    onPress?: () => void;
    disabled?: boolean;
    color?: string;
    size?: number;
    style?: ViewStyle;
}

export function RadioButton({
    status,
    onPress,
    disabled = false,
    color,
    size = 20,
    style,
}: RadioButtonProps) {
    const theme = useTheme();
    const isChecked = status === 'checked';
    const activeColor = color || theme.colors.primary;
    const ringColor = isChecked ? activeColor : theme.colors.border;
    const dotSize = Math.round(size * 0.5);

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={[
                styles.container,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    borderColor: ringColor,
                },
                disabled && styles.disabled,
                style,
            ]}
        >
            {isChecked && (
                <View
                    style={[
                        styles.dot,
                        {
                            width: dotSize,
                            height: dotSize,
                            borderRadius: dotSize / 2,
                            backgroundColor: activeColor,
                        },
                    ]}
                />
            )}
        </Pressable>
    );
}

export interface RadioButtonGroupProps {
    value: string;
    onValueChange: (value: string) => void;
    children: React.ReactNode;
}

export function RadioButtonGroup({
    value,
    onValueChange,
    children,
}: RadioButtonGroupProps) {
    return (
        <View>
            {React.Children.map(children, (child) => {
                if (React.isValidElement(child)) {
                    const childElement = child as React.ReactElement<any>;
                    return React.cloneElement(childElement, {
                        status: childElement.props.value === value ? 'checked' : 'unchecked',
                        onPress: () => onValueChange(childElement.props.value),
                    });
                }
                return child;
            })}
        </View>
    );
}

export interface RadioButtonItemProps {
    label: string;
    value: string;
    supportingText?: string;
    status?: 'checked' | 'unchecked';
    onPress?: () => void;
    disabled?: boolean;
    style?: ViewStyle;
    labelStyle?: StyleProp<TextStyle>;
    supportingStyle?: StyleProp<TextStyle>;
}

export function RadioButtonItem({
    label,
    value,
    supportingText,
    status = 'unchecked',
    onPress,
    disabled = false,
    style,
    labelStyle,
    supportingStyle,
}: RadioButtonItemProps) {
    const theme = useTheme();

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={[styles.itemContainer, disabled && styles.disabled, style]}
        >
            <View style={styles.textBlock}>
                <AppText variant="body" style={[{ color: theme.colors.textPrimary }, labelStyle]}>
                    {label}
                </AppText>
                {supportingText && (
                    <AppText variant="caption" style={[{ color: theme.colors.textSecondary }, supportingStyle]}>
                        {supportingText}
                    </AppText>
                )}
            </View>
            <RadioButton
                value={value}
                status={status}
                disabled={disabled}
            />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dot: {},
    disabled: {
        opacity: 0.5,
    },
    itemContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        gap: spacing.md,
    },
    textBlock: {
        flex: 1,
    },
});

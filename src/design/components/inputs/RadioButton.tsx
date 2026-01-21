// RadioButton - Cross-platform radio button
// Replaces Paper's RadioButton

import React from 'react';
import { View, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';

export interface RadioButtonProps {
    value: string;
    status: 'checked' | 'unchecked';
    onPress?: () => void;
    disabled?: boolean;
    color?: string;
}

export function RadioButton({
    status,
    onPress,
    disabled = false,
    color,
}: RadioButtonProps) {
    const theme = useTheme();
    const isChecked = status === 'checked';
    const activeColor = color || theme.colors.primary;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={[
                styles.container,
                {
                    borderColor: isChecked ? activeColor : theme.colors.border,
                },
                disabled && styles.disabled,
            ]}
        >
            {isChecked && (
                <View
                    style={[
                        styles.dot,
                        { backgroundColor: activeColor },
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
                    return React.cloneElement(child as React.ReactElement<any>, {
                        status: child.props.value === value ? 'checked' : 'unchecked',
                        onPress: () => onValueChange(child.props.value),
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
    status?: 'checked' | 'unchecked';
    onPress?: () => void;
    disabled?: boolean;
    style?: ViewStyle;
}

export function RadioButtonItem({
    label,
    value,
    status = 'unchecked',
    onPress,
    disabled = false,
    style,
}: RadioButtonItemProps) {
    const theme = useTheme();

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={[styles.itemContainer, disabled && styles.disabled, style]}
        >
            <AppText variant="body">{label}</AppText>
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
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    disabled: {
        opacity: 0.5,
    },
    itemContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 16,
    },
});

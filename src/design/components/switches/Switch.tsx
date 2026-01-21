// Switch - Cross-platform themed Switch wrapper
// Uses React Native's native Switch component

import React from 'react';
import { Switch as RNSwitch, SwitchProps as RNSwitchProps, Platform } from 'react-native';
import { useTheme } from '@/design/theme';

export interface SwitchProps extends Omit<RNSwitchProps, 'trackColor' | 'thumbColor' | 'ios_backgroundColor'> {
    value: boolean;
    onValueChange: (value: boolean) => void;
    disabled?: boolean;
}

export function Switch({
    value,
    onValueChange,
    disabled = false,
    ...props
}: SwitchProps) {
    const theme = useTheme();

    return (
        <RNSwitch
            value={value}
            onValueChange={onValueChange}
            disabled={disabled}
            trackColor={{
                false: theme.colors.border,
                true: theme.colors.primary,
            }}
            thumbColor={
                Platform.OS === 'android'
                    ? value
                        ? theme.colors.onPrimary
                        : theme.colors.surface
                    : undefined
            }
            ios_backgroundColor={theme.colors.border}
            {...props}
        />
    );
}

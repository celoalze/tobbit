// TextInput - Cross-platform themed TextInput
// Replaces Paper's TextInput with pure React Native

import React, { forwardRef } from 'react';
import {
    TextInput as RNTextInput,
    TextInputProps as RNTextInputProps,
    StyleSheet,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';

export interface TextInputProps extends RNTextInputProps {
    label?: string;
    error?: boolean;
    helperText?: string;
    containerStyle?: ViewStyle;
    /**
     * Visual mode: 'flat' (underline) or 'outlined' (border)
     */
    mode?: 'flat' | 'outlined';
}

export const TextInput = forwardRef<RNTextInput, TextInputProps>(
    (
        {
            label,
            error = false,
            helperText,
            containerStyle,
            mode = 'outlined',
            style,
            ...props
        },
        ref
    ) => {
        const theme = useTheme();

        const borderColor = error
            ? theme.colors.error
            : theme.colors.border;

        return (
            <View style={[styles.container, containerStyle]}>
                {label && (
                    <AppText
                        variant="caption"
                        style={[
                            styles.label,
                            { color: error ? theme.colors.error : theme.colors.textSecondary },
                        ]}
                    >
                        {label}
                    </AppText>
                )}
                <RNTextInput
                    ref={ref}
                    placeholderTextColor={theme.colors.textSecondary}
                    style={[
                        styles.input,
                        {
                            color: theme.colors.textPrimary,
                            backgroundColor: mode === 'outlined' ? 'transparent' : theme.colors.surface,
                            borderColor: mode === 'outlined' ? borderColor : 'transparent',
                            borderWidth: mode === 'outlined' ? 1 : 0,
                            borderBottomColor: borderColor,
                            borderBottomWidth: 1,
                            borderRadius: mode === 'outlined' ? theme.radius.sm : 0,
                        },
                        style,
                    ]}
                    {...props}
                />
                {helperText && (
                    <AppText
                        variant="captionMuted"
                        style={[
                            styles.helper,
                            { color: error ? theme.colors.error : theme.colors.textSecondary },
                        ]}
                    >
                        {helperText}
                    </AppText>
                )}
            </View>
        );
    }
);

TextInput.displayName = 'TextInput';

const styles = StyleSheet.create({
    container: {
        marginVertical: 8,
    },
    label: {
        marginBottom: 4,
    },
    input: {
        paddingHorizontal: 12,
        paddingVertical: 12,
        fontSize: 16,
    },
    helper: {
        marginTop: 4,
    },
});

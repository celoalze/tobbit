// TextInput - Cross-platform themed TextInput
// Replaces Paper's TextInput with pure React Native

import React, { forwardRef } from 'react';
import {
    TextInput as RNTextInput,
    TextInputProps as RNTextInputProps,
    StyleSheet,
    View,
    ViewStyle,
    TextStyle,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';
import { fontSize } from '@/design/tokens/typography';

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
        const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;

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
                    allowFontScaling={false}
                    placeholderTextColor={theme.colors.textSecondary}
                    style={(() => {
                        const mergedStyle = StyleSheet.flatten([
                            styles.input,
                            {
                                color: theme.colors.textPrimary,
                                backgroundColor: mode === 'outlined' ? 'transparent' : theme.colors.surface,
                                borderColor: mode === 'outlined' ? borderColor : 'transparent',
                                borderWidth: mode === 'outlined' ? 1 : 0,
                                borderBottomColor: borderColor,
                                borderBottomWidth: 1,
                                borderRadius: mode === 'outlined' ? theme.radius.sm : 0,
                                fontSize: fontSize.md,
                            },
                            style,
                        ]) as TextStyle;

                        if (mergedStyle?.fontSize) {
                            const scaledFontSize = Math.round(
                                mergedStyle.fontSize * fontScaleMultiplier
                            );
                            mergedStyle.fontSize = scaledFontSize;
                            if (mergedStyle.lineHeight) {
                                mergedStyle.lineHeight = Math.round(
                                    mergedStyle.lineHeight * fontScaleMultiplier
                                );
                            } else {
                                mergedStyle.lineHeight = Math.round(scaledFontSize * 1.4);
                            }
                        }

                        return mergedStyle;
                    })()}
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
    },
    helper: {
        marginTop: 4,
    },
});

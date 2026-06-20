import React, { forwardRef, useMemo, useState } from 'react';
import {
    TextInput as RNTextInput,
    TextInputProps as RNTextInputProps,
    View,
    StyleSheet,
    TextStyle,
    ViewStyle,
    Pressable,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';

export type TextFieldVariant = 'outlined' | 'filled';
export type TextFieldSize = 'md' | 'lg';

export interface TextFieldProps extends RNTextInputProps {
    label?: string;
    helperText?: string;
    errorText?: string;
    error?: boolean;
    variant?: TextFieldVariant;
    size?: TextFieldSize;
    leadingIcon?: IconName;
    trailingIcon?: IconName;
    onTrailingPress?: () => void;
    leading?: React.ReactNode;
    trailing?: React.ReactNode;
    containerStyle?: ViewStyle;
    fieldStyle?: ViewStyle;
    inputStyle?: TextStyle;
    labelStyle?: TextStyle;
    helperStyle?: TextStyle;
    showCharacterCount?: boolean;
}

export const TextField = forwardRef<RNTextInput, TextFieldProps>(
    (
        {
            label,
            helperText,
            errorText,
            error = false,
            variant = 'outlined',
            size = 'md',
            leadingIcon,
            trailingIcon,
            onTrailingPress,
            leading,
            trailing,
            containerStyle,
            fieldStyle,
            inputStyle,
            labelStyle,
            helperStyle,
            showCharacterCount = false,
            style,
            onFocus,
            onBlur,
            multiline,
            maxLength,
            value,
            ...props
        },
        ref
    ) => {
        const theme = useTheme();
        const [isFocused, setIsFocused] = useState(false);

        const hasError = error || Boolean(errorText);
        const borderColor = hasError
            ? theme.colors.error
            : isFocused
                ? theme.colors.primary
                : theme.colors.border;

        const backgroundColor = variant === 'filled'
            ? theme.colors.surface
            : 'transparent';

        const paddingVertical = size === 'lg' ? spacing.md : spacing.sm;
        const paddingHorizontal = size === 'lg' ? spacing.lg : spacing.md;
        const iconGap = size === 'lg' ? spacing.md : spacing.sm;

        const resolvedHelper = hasError ? (errorText || helperText) : helperText;
        const helperColor = hasError ? theme.colors.error : theme.colors.textSecondary;

        const currentLength = value?.length ?? 0;
        const showCount = showCharacterCount && typeof maxLength === 'number';

        const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
        const scaledFontSize = Math.round(fontSize.md * fontScaleMultiplier);
        const scaledLineHeight = Math.round(scaledFontSize * 1.4);

        const contentStyle = useMemo<ViewStyle>(
            () => ({
                borderColor,
                backgroundColor,
                borderWidth: variant === 'outlined' ? 1 : 0,
                borderRadius: radius.md,
                paddingVertical,
                paddingHorizontal,
                minHeight: multiline ? 96 : undefined,
            }),
            [borderColor, backgroundColor, variant, paddingVertical, paddingHorizontal, multiline]
        );

        return (
            <View style={[styles.container, containerStyle]}>
                {label && (
                    <AppText
                        variant="caption"
                        style={[
                            styles.label,
                            { color: hasError ? theme.colors.error : theme.colors.textSecondary },
                            labelStyle,
                        ]}
                    >
                        {label}
                    </AppText>
                )}

                <View style={[styles.field, contentStyle, fieldStyle]}>
                    {leading || leadingIcon ? (
                        <View style={{ marginRight: iconGap }}>
                            {leading ?? (
                                <Icon
                                    name={leadingIcon as IconName}
                                    size={20}
                                    color={theme.colors.textSecondary}
                                />
                            )}
                        </View>
                    ) : null}

                    <RNTextInput
                        ref={ref}
                        style={[
                            styles.input,
                            {
                                color: theme.colors.textPrimary,
                                fontSize: scaledFontSize,
                                lineHeight: scaledLineHeight,
                            },
                            multiline ? styles.multiline : null,
                            inputStyle,
                            style as TextStyle,
                        ]}
                        placeholderTextColor={theme.colors.textSecondary}
                        allowFontScaling={false}
                        multiline={multiline}
                        onFocus={(e) => {
                            setIsFocused(true);
                            onFocus?.(e);
                        }}
                        onBlur={(e) => {
                            setIsFocused(false);
                            onBlur?.(e);
                        }}
                        maxLength={maxLength}
                        value={value}
                        {...props}
                    />

                    {trailing || trailingIcon ? (
                        <Pressable
                            onPress={onTrailingPress}
                            disabled={!onTrailingPress}
                            style={{ marginLeft: iconGap }}
                        >
                            {trailing ?? (
                                <Icon
                                    name={trailingIcon as IconName}
                                    size={20}
                                    color={theme.colors.textSecondary}
                                />
                            )}
                        </Pressable>
                    ) : null}
                </View>

                {(resolvedHelper || showCount) && (
                    <View style={styles.helperRow}>
                        {resolvedHelper && (
                            <AppText
                                variant="captionMuted"
                                style={[{ color: helperColor }, helperStyle]}
                                numberOfLines={2}
                            >
                                {resolvedHelper}
                            </AppText>
                        )}
                        {showCount && (
                            <AppText
                                variant="captionMuted"
                                style={{ color: theme.colors.textSecondary, marginLeft: spacing.sm }}
                            >
                                {currentLength}/{maxLength}
                            </AppText>
                        )}
                    </View>
                )}
            </View>
        );
    }
);

TextField.displayName = 'TextField';

const styles = StyleSheet.create({
    container: {
        width: '100%',
    },
    label: {
        marginBottom: spacing.xs,
    },
    field: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    input: {
        flex: 1,
        padding: 0,
    },
    multiline: {
        textAlignVertical: 'top',
    },
    helperRow: {
        marginTop: spacing.xs,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
});

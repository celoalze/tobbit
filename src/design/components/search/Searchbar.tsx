// Searchbar - Cross-platform search input
// Replaces Paper's Searchbar

import React from 'react';
import {
    View,
    TextInput as RNTextInput,
    TextInputProps as RNTextInputProps,
    StyleSheet,
    Pressable,
    ViewStyle,
    TextStyle,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '../icons/Icon';
import { fontSize } from '@/design/tokens/typography';

export interface SearchbarProps extends Omit<RNTextInputProps, 'style'> {
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    onIconPress?: () => void;
    onClearIconPress?: () => void;
    style?: ViewStyle;
    inputStyle?: RNTextInputProps['style'];
}

export function Searchbar({
    value,
    onChangeText,
    placeholder = 'Search',
    onIconPress,
    onClearIconPress,
    style,
    inputStyle,
    ...props
}: SearchbarProps) {
    const theme = useTheme();
    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;

    const handleClear = () => {
        onChangeText('');
        onClearIconPress?.();
    };

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.surface,
                    borderRadius: theme.radius.full,
                    borderColor: theme.colors.border,
                    borderWidth: 1,
                },
                style,
            ]}
        >
            <Pressable onPress={onIconPress} style={styles.iconContainer}>
                <Icon name="SearchIcon" size={20} color={theme.colors.textSecondary} />
            </Pressable>
            <RNTextInput
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                allowFontScaling={false}
                placeholderTextColor={theme.colors.textSecondary}
                style={(() => {
                    const mergedStyle = StyleSheet.flatten([
                        styles.input,
                        {
                            color: theme.colors.textPrimary,
                            fontSize: fontSize.md,
                        },
                        inputStyle,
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
            {value.length > 0 && (
                <Pressable onPress={handleClear} style={styles.iconContainer}>
                    <Icon name="DismissIcon" size={20} color={theme.colors.textSecondary} />
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        height: 48,
    },
    iconContainer: {
        padding: 4,
    },
    input: {
        flex: 1,
        marginHorizontal: 8,
        paddingVertical: 8,
    },
});

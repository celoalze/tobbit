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
} from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '../icons/Icon';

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
                placeholderTextColor={theme.colors.textSecondary}
                style={[
                    styles.input,
                    { color: theme.colors.textPrimary },
                    inputStyle,
                ]}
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
        fontSize: 16,
        marginHorizontal: 8,
        paddingVertical: 8,
    },
});

import React, { useRef } from 'react';
import {
    View,
    TextInput as RNTextInput,
    StyleSheet,
    TextStyle,
    ViewStyle,
    ActivityIndicator,
    TouchableOpacity,
    Platform,
} from 'react-native';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { SearchIcon } from '@/design/tokens/iconography';
import { IconButton } from '@/design/components/buttons';

export interface SearchBarProps {
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    onClear?: () => void;
    loading?: boolean;
    autoFocus?: boolean;
    style?: ViewStyle;
    inputStyle?: TextStyle;
    editable?: boolean;
    onSubmitEditing?: () => void;
}

export const SearchBar = ({
    value,
    onChangeText,
    placeholder = 'Search...',
    onClear,
    loading = false,
    autoFocus = false,
    style,
    inputStyle,
    editable = true,
    onSubmitEditing,
}: SearchBarProps) => {
    const theme = useTheme();
    const inputRef = useRef<RNTextInput>(null);

    const handleClear = () => {
        onChangeText('');
        onClear?.();
        inputRef.current?.focus();
    };

    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
    const scaledFontSize = Math.round(fontSize.md * fontScaleMultiplier);

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.surface,
                    borderRadius: radius.full,
                },
                style,
            ]}
        >
            <View style={styles.leadingIcon}>
                <SearchIcon size={24} color={theme.colors.textSecondary} />
            </View>

            <RNTextInput
                ref={inputRef}
                style={[
                    styles.input,
                    {
                        color: theme.colors.textPrimary,
                        fontSize: scaledFontSize,
                    },
                    Platform.OS === 'web' && { outlineStyle: 'none' } as any,
                    inputStyle,
                ]}
                allowFontScaling={false}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={theme.colors.textSecondary}
                autoFocus={autoFocus}
                editable={editable}
                selectionColor={theme.colors.primary}
                onSubmitEditing={onSubmitEditing}
                returnKeyType="search"
            />

            <View style={styles.trailingContainer}>
                {loading ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : value.length > 0 ? (
                    <IconButton
                        icon="dismiss"
                        size={20}
                        onPress={handleClear}
                        iconColor={theme.colors.textSecondary}
                        accessibilityLabel="Clear search"
                    />
                ) : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 56, // M3 standard height for search bar
        paddingHorizontal: spacing.sm,
    },
    leadingIcon: {
        marginLeft: spacing.xs,
        marginRight: spacing.sm,
    },
    input: {
        flex: 1,
        height: '100%',
        paddingVertical: 0, // Remove default padding to center text vertically
    },
    trailingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: spacing.xs,
        marginRight: spacing.xs,
        minWidth: 40, // Ensure space for icon button
        justifyContent: 'center',
    },
});

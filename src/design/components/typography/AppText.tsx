import React from 'react';
import { Text, TextProps, TextStyle, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { fontSize, fontWeight } from '@/design/tokens/typography';

export type TextVariant =
    | 'h1'
    | 'h2'
    | 'h3'
    | 'h4'
    | 'lg'
    | 'sm'
    | 'label'
    | 'title'
    | 'subtitle'
    | 'body'
    | 'bodyMuted'
    | 'caption'
    | 'captionMuted';

export interface AppTextProps extends TextProps {
    children: React.ReactNode;
    variant?: TextVariant;
    color?: string;
    align?: TextStyle['textAlign'];
    weight?: keyof typeof fontWeight;
}

export const AppText = ({
    children,
    variant = 'body',
    color,
    align,
    weight,
    style,
    ...props
}: AppTextProps) => {
    const theme = useTheme();

    const getVariantStyle = (): TextStyle => {
        switch (variant) {
            case 'h1':
                return {
                    fontSize: fontSize.xxl, // 32
                    fontWeight: fontWeight.bold,
                    lineHeight: fontSize.xxl * 1.3,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'h2':
                return {
                    fontSize: fontSize.xl, // 24
                    fontWeight: fontWeight.bold,
                    lineHeight: fontSize.xl * 1.3,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'h3':
                return {
                    fontSize: fontSize.lg, // 20
                    fontWeight: fontWeight.semiBold,
                    lineHeight: fontSize.lg * 1.3,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'h4':
                return {
                    fontSize: fontSize.md, // 16
                    fontWeight: fontWeight.semiBold,
                    lineHeight: fontSize.md * 1.3,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'lg':
                return {
                    fontSize: fontSize.lg, // 20
                    fontWeight: fontWeight.regular,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'sm':
                return {
                    fontSize: fontSize.sm, // 14
                    fontWeight: fontWeight.regular,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'label':
                return {
                    fontSize: fontSize.sm, // 14
                    fontWeight: fontWeight.normal,
                    color: theme.colors.textSecondary,
                    letterSpacing: 0.5,
                };
            case 'title':
                return {
                    fontSize: fontSize.md, // 16
                    fontWeight: fontWeight.semiBold,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'subtitle':
                return {
                    fontSize: fontSize.sm, // 14
                    fontWeight: fontWeight.medium,
                    color: theme.colors.textSecondary,
                };
            case 'body':
                return {
                    fontSize: fontSize.md, // 16
                    fontWeight: fontWeight.regular,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'bodyMuted':
                return {
                    fontSize: fontSize.md, // 16
                    fontWeight: fontWeight.regular,
                    color: theme.colors.textSecondary,
                };
            case 'caption':
                return {
                    fontSize: fontSize.sm, // 14
                    fontWeight: fontWeight.regular,
                    color: theme.colors.textPrimary || theme.colors.onSurface,
                };
            case 'captionMuted':
                return {
                    fontSize: fontSize.sm, // 14
                    fontWeight: fontWeight.regular,
                    color: theme.colors.textSecondary,
                };
            default:
                return {};
        }
    };

    const variantStyle = getVariantStyle();
    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;

    const combinedStyle = StyleSheet.flatten([
        variantStyle,
        color && { color },
        align && { textAlign: align },
        weight && { fontWeight: fontWeight[weight] },
        style,
    ]) as TextStyle;

    if (combinedStyle && fontScaleMultiplier !== 1) {
        if (combinedStyle.fontSize) {
            combinedStyle.fontSize = Math.round(
                combinedStyle.fontSize * fontScaleMultiplier
            );
        }
        if (combinedStyle.lineHeight) {
            combinedStyle.lineHeight = Math.round(
                combinedStyle.lineHeight * fontScaleMultiplier
            );
        }
    }

    return (
        <Text
            allowFontScaling={false}
            style={combinedStyle}
            {...props}
        >
            {children}
        </Text>
    );
};

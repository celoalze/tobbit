import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/design/theme';
import { Header } from '@/design/components/header';
import { SettingsContainer } from './SettingsContainer';
import { Screen } from '@/design/components/navigation';
import { spacing } from '@/design/tokens/spacing';
import { ViewStyle } from 'react-native';

interface SettingsSubPageProps {
    title: string;
    children: React.ReactNode;
    noPadding?: boolean;
    contentStyle?: ViewStyle;
}

/**
 * SettingsSubPage
 * ---------------------------------------------------
 * A wrapper for settings sub-pages that includes a navigation header
 * and consistent styling/padding via SettingsContainer.
 * ---------------------------------------------------
 */
export const SettingsSubPage: React.FC<SettingsSubPageProps> = ({
    title,
    children,
    noPadding = true,
    contentStyle
}) => {
    return (
        <Screen noPadding>
            <Header title={title} showBackButton borderBottom />
            <SettingsContainer
                contentStyle={[
                    noPadding ? undefined : { padding: spacing.md },
                    contentStyle
                ]}
            >
                {children}
            </SettingsContainer>
        </Screen>
    );
};

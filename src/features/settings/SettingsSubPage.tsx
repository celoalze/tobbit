import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/design/theme';
import { Header } from '@/design/components/header';
import { AppTheme } from '@/design/theme/types';
import { SettingsScreen } from './SettingsScreen';
import { Screen } from '@/design/components/navigation';

interface SettingsSubPageProps {
    title: string;
    children: React.ReactNode;
    noPadding?: boolean;
}

/**
 * SettingsSubPage
 * ---------------------------------------------------
 * A wrapper for settings sub-pages that includes a navigation header
 * and consistent styling/padding via SettingsScreen.
 * ---------------------------------------------------
 */
export const SettingsSubPage: React.FC<SettingsSubPageProps> = ({
    title,
    children,
    noPadding = false
}) => {
    return (
        <Screen noPadding>
            <Header title={title} showBackButton borderBottom />
            <SettingsScreen style={noPadding ? { padding: 0 } : undefined}>
                {children}
            </SettingsScreen>
        </Screen>
    );
};

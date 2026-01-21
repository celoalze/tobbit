import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '@/design/theme';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useThemeContext } from '@/core/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { RadioButtonGroup, RadioButtonItem } from '@/design/components/inputs';
import { spacing } from '@/design/tokens/spacing';

export default function AppearanceSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    modePreference: darkModeOption,
    setModePreference,
    currentPalette,
    setPalette,
    availablePalettes
  } = useThemeContext();

  return (
    <SettingsSubPage title={t('settings.appearance')}>
      <View style={styles.container}>
        {/* Theme Settings */}
        <View style={styles.section}>
          <AppText variant="label" style={{ marginLeft: spacing.md, marginBottom: spacing.sm, color: theme.colors.textSecondary }}>
            {t('settings.darkMode')}
          </AppText>
          <RadioButtonGroup
            value={darkModeOption}
            onValueChange={(value) => setModePreference(value as 'off' | 'on' | 'system')}
          >
            <RadioButtonItem
              label={t('settings.darkModeOff')}
              value="off"
            />
            <RadioButtonItem
              label={t('settings.darkModeOn')}
              value="on"
            />
            <RadioButtonItem
              label={t('settings.darkModeSystem')}
              value="system"
            />
          </RadioButtonGroup>
        </View>

        {/* Dark Theme Context (Background) - Dynamic & Scalable */}
        {(darkModeOption === 'on' || (darkModeOption === 'system' && theme.isDark)) && (
          <View style={styles.section}>
            <AppText variant="label" style={{ marginLeft: spacing.md, marginBottom: spacing.sm, color: theme.colors.textSecondary }}>
              {t('settings.background')}
            </AppText>
            <RadioButtonGroup
              value={currentPalette}
              onValueChange={(value) => setPalette(value)}
            >
              {availablePalettes
                .filter(p => p.type === 'dark')
                .map(palette => (
                  <RadioButtonItem
                    key={palette.id}
                    label={palette.name}
                    value={palette.id}
                  />
                ))}
            </RadioButtonGroup>
          </View>
        )}

        {/* Theme Settings */}
        <View style={styles.section} />

      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
});
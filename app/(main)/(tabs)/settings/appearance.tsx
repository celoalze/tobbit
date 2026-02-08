import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useThemeContext } from '@/core/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';
import { RadioButtonGroup, RadioButtonItem } from '@/design/components';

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
        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.darkMode')}</List.Subheader>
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
        </List.Section>

        {/* Dark Theme Context (Background) - Dynamic & Scalable */}
        {(darkModeOption === 'on' || (darkModeOption === 'system' && theme.isDark)) && (
          <List.Section bottomSpacing="xl">
            <List.Subheader>{t('settings.background')}</List.Subheader>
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
          </List.Section>
        )}

      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';

export default function LanguagesSettingsScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();

  const activeLanguage = i18n.resolvedLanguage?.split('-')[0] ?? 'en';

  const languages = [
    { code: 'en', name: t('settings.languageNameEnglish'), nativeName: 'English' },
    { code: 'pt', name: t('settings.languageNamePortuguese'), nativeName: 'Português' },
    { code: 'es', name: t('settings.languageNameSpanish'), nativeName: 'Español' },
  ];

  const handleChangeLanguage = async (languageCode: string) => {
    if (languageCode === activeLanguage) return;
    await i18n.changeLanguage(languageCode);
  };

  return (
    <SettingsSubPage title={t('settings.languages')}>
      <View style={styles.container}>
        <List.Section bottomSpacing="xl">
          {languages.map((language) => (
            <List.Item
              key={language.code}
              title={language.nativeName}
              description={language.name}
              left={(props: any) => (
                <Icon name="globe" size={props.size} color={theme.colors.textPrimary} style={props.style} />
              )}
              right={(props: any) => (
                <Icon
                  name={language.code === activeLanguage ? 'checkmark' : 'chevron-right'}
                  size={props.size}
                  color={theme.colors.textPrimary}
                  style={props.style}
                />
              )}
              onPress={() => handleChangeLanguage(language.code)}
            />
          ))}
        </List.Section>
      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

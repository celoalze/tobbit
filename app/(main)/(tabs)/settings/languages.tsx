import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';

export default function LanguagesSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();

  const languages = [
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
    { code: 'es', name: 'Spanish', nativeName: 'Español' },
  ];

  return (
    <SettingsSubPage title={t('settings.languages')}>
      <View style={styles.container}>
        <List.Section bottomSpacing="xl">
          {languages.map((language) => (
            <List.Item
              key={language.code}
              title={language.nativeName}
              description={language.name}
              left={(props) => <Icon name="globe" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              right={(props) => <Icon name="chevron-right" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              onPress={() => { }}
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

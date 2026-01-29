import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { TouchableRipple } from '@/design/components/buttons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';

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
        <View style={styles.section}>
          {languages.map((language) => (
            <TouchableRipple key={language.code} onPress={() => { }}>
              <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
                <Icon name="GlobeIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
                <Stack style={{ flex: 1 }}>
                  <AppText variant="body">{language.nativeName}</AppText>
                  <AppText variant="caption" color={theme.colors.textSecondary}>{language.name}</AppText>
                </Stack>
                <Icon name="ChevronRightIcon" size={24} color={theme.colors.textSecondary} />
              </Row>
            </TouchableRipple>
          ))}
        </View>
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
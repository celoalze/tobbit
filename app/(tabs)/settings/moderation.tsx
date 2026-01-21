import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { TouchableRipple } from '@/design/components/buttons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';

export default function ModerationSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();

  const items = [
    { title: t('settings.blockedUsers'), description: t('settings.blockedUsersDescription'), icon: 'BlockIcon' },
    { title: t('settings.mutedUsers'), description: t('settings.mutedUsersDescription'), icon: 'SpeakerMuteIcon' },
    { title: t('settings.contentFilters'), description: t('settings.contentFiltersDescription'), icon: 'FilterIcon' },
  ];

  return (
    <SettingsSubPage title={t('settings.moderation')}>
      <View style={styles.container}>
        <View style={styles.section}>
          {items.map((item, index) => (
            <TouchableRipple key={index} onPress={() => { }}>
              <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
                <Icon name={item.icon} size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
                <Stack style={{ flex: 1 }}>
                  <AppText variant="body">{item.title}</AppText>
                  <AppText variant="caption" color={theme.colors.textSecondary}>{item.description}</AppText>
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
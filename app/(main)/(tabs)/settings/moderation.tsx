import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';
import { IconName } from '@/design/tokens/iconography';

export default function ModerationSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();

  const items: Array<{ title: string; description: string; icon: IconName }> = [
    { title: t('settings.blockedUsers'), description: t('settings.blockedUsersDescription'), icon: 'block' },
    { title: t('settings.mutedUsers'), description: t('settings.mutedUsersDescription'), icon: 'speaker-mute' },
    { title: t('settings.contentFilters'), description: t('settings.contentFiltersDescription'), icon: 'filter' },
  ];

  return (
    <SettingsSubPage title={t('settings.moderation')}>
      <View style={styles.container}>
        <List.Section bottomSpacing="xl">
          {items.map((item, index) => (
            <List.Item
              key={index}
              title={item.title}
              description={item.description}
              left={(props: any) => <Icon name={item.icon} size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              right={(props: any) => <Icon name="chevron-right" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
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

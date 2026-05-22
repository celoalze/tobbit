import React from 'react';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { Avatar } from '@/design/components/icons';
import { useSession } from '@/core/state/session';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';
import { IconName } from '@/design/tokens/iconography';
import { useRouter } from 'expo-router';
import { useSnackbar } from '@/design/components/snackbar';
import * as Clipboard from 'expo-clipboard';

export default function AccountSettingsScreen() {
  const theme = useTheme();
  const { session } = useSession();
  const { t } = useTranslation();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  const menuItems: Array<{ title: string; icon: IconName; route: string }> = [
    { title: t('settings.editProfile'), icon: 'edit', route: '/settings/edit-profile' },
    { title: t('settings.changePassword'), icon: 'lock-closed', route: '/settings/change-password' },
    { title: t('settings.emailSettings'), icon: 'mail', route: '/settings/email' },
  ];

  const handleCopyDid = async () => {
    if (!session?.did) return;
    await Clipboard.setStringAsync(session.did);
    showSnackbar({ message: t('common.copied') });
  };

  return (
    <>
      <SeoHead
        title={`${t('settings.account')} - ${APP_NAME}`}
        description={t('settings.accountDescription', { appName: APP_NAME })}
      />
      <SettingsSubPage title={t('settings.account')}>
        <View style={styles.container}>
          <List.Section bottomSpacing="xl">
            <List.Item
              title={(session as any)?.displayName || session?.handle || t('settings.account')}
              description={session?.handle ? `@${session.handle}` : undefined}
              left={() => (
                <Avatar
                  size={48}
                  uri={(session as any)?.avatar}
                  fallbackIcon="account"
                />
              )}
            />
          </List.Section>

          {/* Account Options */}
          <List.Section bottomSpacing="xl">
            {menuItems.map((item, index) => (
              <List.Item
                key={index}
                title={item.title}
                left={(props: any) => <Icon name={item.icon} size={props.size} color={theme.colors.textPrimary} style={props.style} />}
                right={(props: any) => <Icon name="chevron-right" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
                onPress={() => router.push(item.route as any)}
              />
            ))}
          </List.Section>

          {/* Account Info */}
          <List.Section bottomSpacing="xl">
            <List.Item
              title={t('settings.accountInfo')}
              description={session?.did}
              left={(props: any) => <Icon name="info" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              right={(props: any) => <Icon name="clipboard" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              onPress={handleCopyDid}
            />
            {session?.email && (
              <List.Item
                title={t('settings.emailSettings')}
                description={session.email}
                left={(props: any) => <Icon name="mail" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
                right={(props: any) => <Icon name="chevron-right" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
                onPress={() => router.push('/settings/email' as any)}
              />
            )}
          </List.Section>
        </View>
      </SettingsSubPage>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});



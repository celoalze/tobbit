import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { List, RadioButtonGroup, RadioButtonItem, Spinner } from '@/design/components';
import { useChatSettingsQuery, useUpdateChatSettingsMutation } from '@/features/messages/hooks/useChatSettings';
import { spacing } from '@/design/tokens/spacing';

export default function ChatSettingsScreen() {
    const { t } = useTranslation();
    
    const { data: settings, isLoading } = useChatSettingsQuery();
    const updateMutation = useUpdateChatSettingsMutation();

    const handleMessagesFromChange = (value: string) => {
        updateMutation.mutate({ allowIncoming: value as 'all' | 'none' | 'following' });
    };

    const handleGroupInvitesFromChange = (value: string) => {
        updateMutation.mutate({ allowGroupInvites: value as 'all' | 'none' | 'following' });
    };

    return (
        <SettingsSubPage title={t('navigation.messages') || 'Messages'}>
            <View style={styles.container}>
                {isLoading ? (
                    <View style={styles.spinnerContainer}>
                        <Spinner size="large" />
                    </View>
                ) : (
                    <>
                        <List.Section bottomSpacing="xl">
                            <List.Subheader>{t('settings.allowMessagesFrom') || 'Allow direct messages from'}</List.Subheader>
                            <View style={styles.descriptionContainer}>
                                <RadioButtonGroup
                                    value={settings?.allowIncoming || 'following'}
                                    onValueChange={handleMessagesFromChange}
                                >
                                    <RadioButtonItem
                                        label={t('settings.everyone') || 'Everyone'}
                                        value="all"
                                        supportingText={t('settings.allowMessagesFromDescription') || 'You can continue ongoing conversations regardless of which setting you choose.'}
                                    />
                                    <RadioButtonItem
                                        label={t('settings.peopleIFollow') || 'People I follow'}
                                        value="following"
                                        supportingText={t('settings.allowMessagesFromDescription') || 'You can continue ongoing conversations regardless of which setting you choose.'}
                                    />
                                    <RadioButtonItem
                                        label={t('settings.noOne') || 'No one'}
                                        value="none"
                                        supportingText={t('settings.allowMessagesFromDescription') || 'You can continue ongoing conversations regardless of which setting you choose.'}
                                    />
                                </RadioButtonGroup>
                            </View>
                        </List.Section>

                        <List.Section bottomSpacing="xl">
                            <List.Subheader>{t('settings.allowGroupInvitesFrom') || 'Allow group chat invites from'}</List.Subheader>
                            <View style={styles.descriptionContainer}>
                                <RadioButtonGroup
                                    value={settings?.allowGroupInvites || 'following'}
                                    onValueChange={handleGroupInvitesFromChange}
                                >
                                    <RadioButtonItem
                                        label={t('settings.everyone') || 'Everyone'}
                                        value="all"
                                        supportingText={t('settings.allowGroupInvitesFromDescription') || 'You can continue ongoing conversations regardless of which setting you choose.'}
                                    />
                                    <RadioButtonItem
                                        label={t('settings.peopleIFollow') || 'People I follow'}
                                        value="following"
                                        supportingText={t('settings.allowGroupInvitesFromDescription') || 'You can continue ongoing conversations regardless of which setting you choose.'}
                                    />
                                    <RadioButtonItem
                                        label={t('settings.noOne') || 'No one'}
                                        value="none"
                                        supportingText={t('settings.allowGroupInvitesFromDescription') || 'You can continue ongoing conversations regardless of which setting you choose.'}
                                    />
                                </RadioButtonGroup>
                            </View>
                        </List.Section>
                    </>
                )}
            </View>
        </SettingsSubPage>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    spinnerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: spacing.xl,
    },
    descriptionContainer: {
        paddingHorizontal: spacing.sm,
    },
});

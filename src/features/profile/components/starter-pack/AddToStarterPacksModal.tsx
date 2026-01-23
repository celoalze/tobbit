import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { Modal, Portal } from '@/design/components/dialogs';
import { AppText } from '@/design/components/typography/AppText';
import { List } from '@/design/components/lists/Lists';
import { Switch } from '@/design/components/switches';
import { spacing } from '@/design/tokens/spacing';
import { useSession } from '@/core/state/session';
import { useStarterPacksWithMembership } from './useStarterPacks';
import { getStarterPackName } from './utils';

interface AddToStarterPacksModalProps {
    visible: boolean;
    onDismiss: () => void;
    targetDid: string;
    targetDisplayName?: string;
}

export const AddToStarterPacksModal = ({
    visible,
    onDismiss,
    targetDid,
    targetDisplayName,
}: AddToStarterPacksModalProps) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const { agent, session } = useSession();

    const { items, isLoading, refetch } = useStarterPacksWithMembership(targetDid);
    const [pendingUri, setPendingUri] = React.useState<string | null>(null);

    const handleToggle = async (starterPackUri: string, listUri?: string, listItemUri?: string) => {
        if (!agent || !session || !listUri) return;
        setPendingUri(starterPackUri);
        try {
            if (listItemUri) {
                const rkey = listItemUri.split('/').pop();
                if (!rkey) throw new Error('Invalid list item URI');
                await agent.api.com.atproto.repo.deleteRecord({
                    repo: session.did,
                    collection: 'app.bsky.graph.listitem',
                    rkey,
                });
            } else {
                await agent.api.com.atproto.repo.createRecord({
                    repo: session.did,
                    collection: 'app.bsky.graph.listitem',
                    record: {
                        $type: 'app.bsky.graph.listitem',
                        subject: targetDid,
                        list: listUri,
                        createdAt: new Date().toISOString(),
                    },
                });
            }
            await refetch();
        } catch (e) {
            console.error('Failed to update starter pack membership', e);
        } finally {
            setPendingUri(null);
        }
    };

    return (
        <Portal>
            <Modal visible={visible} onDismiss={onDismiss}>
                <View style={{ minWidth: 320, maxWidth: 520 }}>
                    <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
                        {t('starterPack.addTo', 'Add to starter packs')}
                    </AppText>
                    {targetDisplayName && (
                        <AppText variant="caption" color={theme.colors.textSecondary} style={{ marginBottom: spacing.md }}>
                            {targetDisplayName}
                        </AppText>
                    )}

                    {isLoading ? (
                        <View style={{ paddingVertical: spacing.lg, alignItems: 'center' }}>
                            <ActivityIndicator color={theme.colors.primary} />
                        </View>
                    ) : items.length === 0 ? (
                        <View style={{ paddingVertical: spacing.lg, alignItems: 'center' }}>
                            <AppText variant="body" color={theme.colors.textSecondary}>
                                {t('starterPack.noPacksForUser', 'You have no starter packs yet.')}
                            </AppText>
                        </View>
                    ) : (
                        <List.Section>
                            {items.map((item) => {
                                const name = getStarterPackName(item.starterPack.record, t('starterPack.untitled', 'Untitled starter pack'));
                                const listUri = item.starterPack.list?.uri;
                                const listItemUri = item.listItem?.uri;
                                const isChecked = !!listItemUri;
                                const isBusy = pendingUri === item.starterPack.uri;

                                return (
                                    <List.Item
                                        key={item.starterPack.uri}
                                        title={name}
                                        description={t('starterPack.peopleCount', '{{count}} people', { count: item.starterPack.list?.listItemCount ?? 0 })}
                                        leftIcon="gift"
                                        right={() => (
                                            <Switch
                                                value={isChecked}
                                                onValueChange={() => handleToggle(item.starterPack.uri, listUri, listItemUri)}
                                                disabled={isBusy}
                                            />
                                        )}
                                    />
                                );
                            })}
                        </List.Section>
                    )}
                </View>
            </Modal>
        </Portal>
    );
};

export default AddToStarterPacksModal;

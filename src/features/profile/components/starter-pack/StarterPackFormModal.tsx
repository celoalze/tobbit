import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Modal, Portal } from '@/design/components/dialogs';
import { AppText } from '@/design/components/typography/AppText';
import { TextInput } from '@/design/components/inputs/TextInput';
import { Button } from '@/design/components/buttons';
import { spacing } from '@/design/tokens/spacing';
import { parseFeedUris } from './utils';

interface StarterPackFormModalProps {
    visible: boolean;
    onDismiss: () => void;
    onSubmit: (payload: { name: string; description?: string; feeds?: string[] }) => void;
    isSubmitting?: boolean;
    mode?: 'create' | 'edit';
    initialName?: string;
    initialDescription?: string;
    initialFeeds?: string;
}

export const StarterPackFormModal = ({
    visible,
    onDismiss,
    onSubmit,
    isSubmitting,
    mode = 'create',
    initialName = '',
    initialDescription = '',
    initialFeeds = '',
}: StarterPackFormModalProps) => {
    const { t } = useTranslation();
    const [name, setName] = React.useState(initialName);
    const [description, setDescription] = React.useState(initialDescription);
    const [feedsText, setFeedsText] = React.useState(initialFeeds);

    React.useEffect(() => {
        if (!visible) return;
        setName(initialName);
        setDescription(initialDescription);
        setFeedsText(initialFeeds);
    }, [visible, initialName, initialDescription, initialFeeds]);

    const handleSubmit = () => {
        const trimmedName = name.trim();
        if (!trimmedName) return;
        const feeds = parseFeedUris(feedsText);
        onSubmit({
            name: trimmedName,
            description: description.trim() || undefined,
            feeds: feeds.length ? feeds : undefined,
        });
    };

    return (
        <Portal>
            <Modal visible={visible} onDismiss={onDismiss}>
                <View style={{ minWidth: 320, maxWidth: 520 }}>
                    <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
                        {mode === 'create'
                            ? t('starterPack.create', 'Create starter pack')
                            : t('starterPack.edit', 'Edit starter pack')}
                    </AppText>

                    <TextInput
                        label={t('starterPack.nameLabel', 'Name')}
                        value={name}
                        onChangeText={setName}
                        placeholder={t('starterPack.namePlaceholder', 'Starter pack name')}
                    />
                    <TextInput
                        label={t('starterPack.descriptionLabel', 'Description')}
                        value={description}
                        onChangeText={setDescription}
                        placeholder={t('starterPack.descriptionPlaceholder', 'Why should people follow these accounts?')}
                        multiline
                        numberOfLines={3}
                        style={{ minHeight: 80, textAlignVertical: 'top' }}
                    />
                    <TextInput
                        label={t('starterPack.feedsLabel', 'Feed URIs (one per line)')}
                        value={feedsText}
                        onChangeText={setFeedsText}
                        placeholder={t('starterPack.feedsPlaceholder', 'at://did:.../app.bsky.feed.generator/...')}
                        multiline
                        numberOfLines={3}
                        style={{ minHeight: 80, textAlignVertical: 'top' }}
                    />

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.md }}>
                        <Button
                            variant="ghost"
                            size="sm"
                            label={t('common.cancel', 'Cancel')}
                            onPress={onDismiss}
                            style={{ marginRight: spacing.sm }}
                        />
                        <Button
                            variant="primary"
                            size="sm"
                            label={mode === 'create' ? t('starterPack.create', 'Create starter pack') : t('common.save', 'Save')}
                            onPress={handleSubmit}
                            loading={isSubmitting}
                            disabled={isSubmitting || !name.trim()}
                        />
                    </View>
                </View>
            </Modal>
        </Portal>
    );
};

export default StarterPackFormModal;

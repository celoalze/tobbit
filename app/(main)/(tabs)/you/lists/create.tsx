import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useTheme } from '@/design/theme';

import { Screen } from '@/design/components/navigation';
import { Header } from '@/design/components/header';
import { Stack } from '@/design/components/lists';
import { AppText, Button } from '@/design/components';
import { TextInput } from '@/design/components/inputs';
import { Icon } from '@/design/components/icons';
import { useLists } from '@/features/list/hooks/useLists';
import { spacing } from '@/design/tokens/spacing';

import * as ImagePicker from 'expo-image-picker';
import { Avatar } from '@/design/components/icons';

export default function CreateListScreen() {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const { createList } = useLists();

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [image, setImage] = useState<string | null>(null);

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled) {
            setImage(result.assets[0].uri);
        }
    };

    const handleSave = () => {
        if (!name.trim()) return;

        createList.mutate({
            name,
            description,
            avatar: image,
        }, {
            onSuccess: () => {
                router.back();
            }
        });
    };

    return (
        <Screen>
            <Header
                title={t('lists.create', 'Create List')}
                showBackButton
                onBackPress={() => router.replace('/you/lists')}
            />
            <ScrollView contentContainerStyle={{ padding: spacing.md }}>
                <Stack gap="md" style={{ alignItems: 'center' }}>
                    <TouchableOpacity onPress={pickImage}>
                        <View style={{ position: 'relative' }}>
                            <Avatar uri={image} size={80} fallbackIcon="camera" />
                            <View style={{
                                position: 'absolute',
                                bottom: 0,
                                right: 0,
                                backgroundColor: theme.colors.primary,
                                borderRadius: 12,
                                padding: 4
                            }}>
                                <Icon name="CameraIcon" size={16} color={theme.colors.onPrimary} />
                            </View>
                        </View>
                        <AppText style={{ marginTop: 8, textAlign: 'center', color: theme.colors.primary }}>
                            {t('lists.uploadAvatar', 'Upload Avatar')}
                        </AppText>
                    </TouchableOpacity>

                    <TextInput
                        label={t('lists.namePlaceholder', 'List Name')}
                        value={name}
                        onChangeText={setName}
                        style={{ backgroundColor: theme.colors.surface, width: '100%' }}
                    />

                    <TextInput
                        label={t('lists.descPlaceholder', 'Description (optional)')}
                        value={description}
                        onChangeText={setDescription}
                        multiline
                        numberOfLines={3}
                        style={{ backgroundColor: theme.colors.surface, width: '100%' }}
                    />

                    <Button
                        variant="primary"
                        label={t('common.save', 'Save')}
                        onPress={handleSave}
                        loading={createList.isPending}
                        disabled={!name.trim() || createList.isPending}
                        fullWidth
                        style={{ marginTop: spacing.md }}
                    />
                </Stack>
            </ScrollView>
        </Screen>
    );
}

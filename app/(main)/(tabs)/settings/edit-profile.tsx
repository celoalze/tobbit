import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useSession } from '@/core/state/session';
import { List, Stack } from '@/design/components';
import { TextField } from '@/design/components';
import { Button } from '@/design/components/buttons';
import { Avatar } from '@/design/components/icons';
import { useSnackbar } from '@/design/components/snackbar';
import { spacing } from '@/design/tokens/spacing';

type PickedImage = {
  uri: string;
  mimeType?: string;
};

export default function EditProfileSettingsScreen() {
  const { t } = useTranslation();
  const { agent, session } = useSession();
  const queryClient = useQueryClient();
  const { showSnackbar } = useSnackbar();

  const [displayName, setDisplayName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [avatar, setAvatar] = React.useState<PickedImage | null>(null);
  const [avatarChanged, setAvatarChanged] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const { data: profile, isLoading } = useQuery({
    queryKey: ['my-profile', session?.did],
    queryFn: async () => {
      if (!agent || !session?.did) return null;
      const { data } = await agent.getProfile({ actor: session.did });
      return data;
    },
    enabled: !!agent && !!session?.did,
  });

  React.useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setDescription(profile.description || '');
    setAvatar(profile.avatar ? { uri: profile.avatar } : null);
    setAvatarChanged(false);
  }, [profile]);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showSnackbar({ message: t('media.permissionRequired', 'Permissao necessaria para acessar fotos') });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const picked = { uri: asset.uri, mimeType: asset.mimeType };
    setAvatar(picked);
    setAvatarChanged(true);
  };

  const removeImage = () => {
    setAvatar(null);
    setAvatarChanged(true);
  };

  const saveProfile = async () => {
    if (!agent || !session?.did) return;
    setIsSaving(true);
    try {
      await agent.upsertProfile(async (existing) => {
        const next = { ...(existing ?? {}) };
        const display = displayName.trim();
        const bio = description.trim();

        next.displayName = display.length ? display : undefined;
        next.description = bio.length ? bio : undefined;

        if (avatarChanged) {
          if (avatar?.uri) {
            const res = await fetch(avatar.uri);
            const blob = await res.blob();
            const upload = await agent.uploadBlob(blob, {
              encoding: avatar.mimeType || 'image/jpeg',
            });
            next.avatar = upload.data.blob;
          } else {
            delete (next as any).avatar;
          }
        }

        return next;
      });

      queryClient.invalidateQueries({ queryKey: ['my-profile', session?.did] });
      showSnackbar({ message: t('settings.profileUpdated', 'Perfil atualizado') });
      setAvatarChanged(false);
    } catch (e) {
      console.error('[EditProfile] Failed to save profile', e);
      showSnackbar({ message: t('common.error', 'Erro ao salvar alteracoes') });
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = avatarChanged || (displayName !== (profile?.displayName || '')) || (description !== (profile?.description || ''));

  return (
    <SettingsSubPage title={t('settings.editProfile')} contentStyle={{ paddingBottom: spacing.xl }}>
      <Stack gap="md">
        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.profilePhoto', 'Foto de perfil')}</List.Subheader>
          <List.Item
            title={t('settings.profilePhoto', 'Foto de perfil')}
            description={t('settings.profilePhotoDescription', 'Atualize sua foto de perfil')}
            left={() => (
              <Avatar
                size={48}
                uri={avatar?.uri}
                fallbackIcon="account"
              />
            )}
            right={() => (
              <Button
                label={t('common.change', 'Alterar')}
                size="sm"
                variant="outline"
                onPress={pickImage}
              />
            )}
            onPress={pickImage}
          />
          {avatar?.uri && (
            <List.Item
              title={t('common.remove', 'Remover')}
              leftIcon="delete"
              onPress={removeImage}
            />
          )}
        </List.Section>

        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.profileInfo', 'Informacoes')}</List.Subheader>
          <View style={styles.form}>
            <TextField
              label={t('settings.displayName', 'Nome de exibicao')}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder={t('settings.displayNamePlaceholder', 'Seu nome')}
            />
            <TextField
              label={t('settings.bio', 'Bio')}
              value={description}
              onChangeText={setDescription}
              placeholder={t('settings.bioPlaceholder', 'Fale um pouco sobre voce')}
              multiline
              numberOfLines={4}
              inputStyle={{ minHeight: 96, textAlignVertical: 'top' }}
            />
          </View>
        </List.Section>

        <View style={styles.actions}>
          <Button
            label={isSaving ? t('common.saving', 'Salvando...') : t('common.save', 'Salvar')}
            onPress={saveProfile}
            disabled={!hasChanges || isSaving || isLoading}
            loading={isSaving}
            fullWidth
          />
        </View>
      </Stack>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  form: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  actions: {
    paddingHorizontal: spacing.md,
  },
});

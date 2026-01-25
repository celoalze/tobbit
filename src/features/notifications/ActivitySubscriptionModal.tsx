import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppBskyActorDefs, AppBskyNotificationDefs } from '@atproto/api';
import { useTranslation } from 'react-i18next';

import { Modal, Portal } from '@/design/components/dialogs';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { Switch } from '@/design/components/switches';
import { spacing } from '@/design/tokens/spacing';
import { useTheme } from '@/design/theme';
import { useActivitySubscriptionMutation } from './hooks/useActivitySubscriptions';

interface ActivitySubscriptionModalProps {
  visible: boolean;
  onDismiss: () => void;
  profile: AppBskyActorDefs.ProfileViewDetailed;
}

const getInitialState = (
  activitySubscription?: AppBskyNotificationDefs.ActivitySubscription,
) => ({
  post: !!activitySubscription?.post,
  reply: !!activitySubscription?.reply,
});

export const ActivitySubscriptionModal = ({
  visible,
  onDismiss,
  profile,
}: ActivitySubscriptionModalProps) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { mutate, isPending, error } = useActivitySubscriptionMutation();

  const [state, setState] = React.useState(() =>
    getInitialState(profile.viewer?.activitySubscription),
  );

  React.useEffect(() => {
    if (!visible) return;
    setState(getInitialState(profile.viewer?.activitySubscription));
  }, [visible, profile.viewer?.activitySubscription]);

  const handlePostToggle = (next: boolean) => {
    if (!next) {
      setState({ post: false, reply: false });
      return;
    }
    setState((prev) => ({ ...prev, post: true }));
  };

  const handleReplyToggle = (next: boolean) => {
    if (next) {
      setState({ post: true, reply: true });
      return;
    }
    setState((prev) => ({ ...prev, reply: false }));
  };

  const handleSave = () => {
    mutate(
      {
        profile,
        activitySubscription: {
          post: state.post,
          reply: state.reply,
        },
      },
      {
        onSuccess: () => {
          onDismiss();
        },
      },
    );
  };

  const hasChanges = (() => {
    const initial = getInitialState(profile.viewer?.activitySubscription);
    return initial.post !== state.post || initial.reply !== state.reply;
  })();

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={{ width: '100%' }}
      >
        <View style={styles.header}>
          <AppText variant="h3" style={{ color: theme.colors.textPrimary }}>
            {t('profile.activityNotifications', 'Notificacoes de atividade')}
          </AppText>
          <AppText
            variant="body"
            style={{ color: theme.colors.textSecondary, marginTop: spacing.xs }}
          >
            {t(
              'profile.activityNotificationsDescription',
              `Escolha quais notificacoes deseja receber de @${profile.handle}.`,
            )}
          </AppText>
        </View>

        <View style={styles.row}>
          <View style={styles.rowText}>
            <AppText variant="body" style={{ color: theme.colors.textPrimary }}>
              {t('profile.activityPosts', 'Posts')}
            </AppText>
          </View>
          <Switch value={state.post} onValueChange={handlePostToggle} />
        </View>

        <View style={styles.row}>
          <View style={styles.rowText}>
            <AppText variant="body" style={{ color: theme.colors.textPrimary }}>
              {t('profile.activityReplies', 'Replies')}
            </AppText>
            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
              {t(
                'profile.activityRepliesHint',
                'Inclui respostas quando voce acompanha os posts.',
              )}
            </AppText>
          </View>
          <Switch
            value={state.reply}
            onValueChange={handleReplyToggle}
            disabled={!state.post}
          />
        </View>

        {error && (
          <AppText
            variant="body"
            style={{ color: theme.colors.error, marginTop: spacing.md }}
          >
            {t(
              'profile.activityNotificationsError',
              'Nao foi possivel salvar as alteracoes.',
            )}
          </AppText>
        )}

        <View style={styles.actions}>
          <Button
            label={t('common.cancel', 'Cancelar')}
            variant="secondary"
            size="md"
            onPress={onDismiss}
            style={{ flex: 1 }}
          />
          <Button
            label={t('common.save', 'Salvar')}
            variant={state.post || state.reply ? 'primary' : 'danger'}
            size="md"
            onPress={handleSave}
            loading={isPending}
            disabled={!hasChanges || isPending}
            style={{ flex: 1 }}
          />
        </View>
      </Modal>
    </Portal>
  );
};

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  rowText: {
    flex: 1,
    marginRight: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});

export default ActivitySubscriptionModal;

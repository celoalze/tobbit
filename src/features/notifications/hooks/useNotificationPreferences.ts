import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppBskyNotificationDefs } from '@atproto/api';

import { useSession } from '@/core/state/session';

export const RQKEY_NOTIFICATION_PREFERENCES = ['notification-preferences'];

export function useNotificationPreferencesQuery(enabled: boolean = true) {
  const { agent } = useSession();

  return useQuery({
    queryKey: RQKEY_NOTIFICATION_PREFERENCES,
    enabled: !!agent?.session && enabled,
    queryFn: async () => {
      if (!agent?.session) {
        return null;
      }
      const res = await agent.app.bsky.notification.getPreferences();
      return res.data.preferences as AppBskyNotificationDefs.Preferences;
    },
  });
}

export function useNotificationPreferencesMutation() {
  const { agent } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      update: Partial<AppBskyNotificationDefs.Preferences>,
    ) => {
      if (!agent?.session) {
        throw new Error('Not authenticated');
      }
      const res = await agent.app.bsky.notification.putPreferencesV2(update);
      return res.data.preferences as AppBskyNotificationDefs.Preferences;
    },
    onMutate: (update) => {
      queryClient.setQueryData(
        RQKEY_NOTIFICATION_PREFERENCES,
        (old?: AppBskyNotificationDefs.Preferences | null) => {
          if (!old) return old;
          return { ...old, ...update };
        },
      );
    },
    onSuccess: (data) => {
      queryClient.setQueryData(RQKEY_NOTIFICATION_PREFERENCES, data);
    },
  });
}

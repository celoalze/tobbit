import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppBskyActorDefs, AppBskyNotificationDefs } from '@atproto/api';

import { useSession } from '@/core/state/session';

export const RQKEY_ACTIVITY_SUBSCRIPTIONS = ['activity-subscriptions'];

export function useActivitySubscriptionsQuery(enabled: boolean = true) {
  const { agent } = useSession();

  return useInfiniteQuery({
    queryKey: RQKEY_ACTIVITY_SUBSCRIPTIONS,
    enabled: !!agent?.session && enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      if (!agent?.session) {
        return { subscriptions: [], cursor: undefined };
      }
      const res = await agent.app.bsky.notification.listActivitySubscriptions({
        cursor: pageParam,
        limit: 50,
      });
      return res.data;
    },
    getNextPageParam: (lastPage) => lastPage.cursor,
  });
}

export function upsertActivitySubscriptionInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  profile: AppBskyActorDefs.ProfileView,
  activitySubscription: AppBskyNotificationDefs.ActivitySubscription,
) {
  const hasAny = activitySubscription.post || activitySubscription.reply;

  queryClient.setQueriesData(
    { queryKey: RQKEY_ACTIVITY_SUBSCRIPTIONS },
    (oldData: any) => {
      if (!oldData?.pages) return oldData;

      let found = false;
      const pages = oldData.pages.map((page: any) => {
        const updated = page.subscriptions
          .map((item: AppBskyActorDefs.ProfileView) => {
            if (item.did !== profile.did) return item;
            found = true;
            return {
              ...item,
              viewer: {
                ...(item.viewer || {}),
                activitySubscription,
              },
            };
          })
          .filter((item: AppBskyActorDefs.ProfileView) =>
            hasAny ? true : item.did !== profile.did,
          );

        return {
          ...page,
          subscriptions: updated,
        };
      });

      if (!found && hasAny) {
        const firstPage = pages[0] || { subscriptions: [], cursor: undefined };
        pages[0] = {
          ...firstPage,
          subscriptions: [
            {
              ...profile,
              viewer: {
                ...(profile.viewer || {}),
                activitySubscription,
              },
            },
            ...firstPage.subscriptions,
          ],
        };
      }

      return {
        ...oldData,
        pages,
      };
    },
  );
}

export function updateProfileActivitySubscriptionInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  profileDid: string,
  activitySubscription: AppBskyNotificationDefs.ActivitySubscription,
) {
  const hasAny = activitySubscription.post || activitySubscription.reply;

  queryClient.setQueriesData(
    {
      predicate: (query) =>
        Array.isArray(query.queryKey) && query.queryKey[0] === 'profile',
    },
    (oldData: any) => {
      if (!oldData || oldData.did !== profileDid) return oldData;

      const nextViewer = { ...(oldData.viewer || {}) };
      if (hasAny) {
        nextViewer.activitySubscription = activitySubscription;
      } else {
        delete nextViewer.activitySubscription;
      }

      return {
        ...oldData,
        viewer: nextViewer,
      };
    },
  );
}

export function useActivitySubscriptionMutation() {
  const { agent } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      profile,
      activitySubscription,
    }: {
      profile: AppBskyActorDefs.ProfileView;
      activitySubscription: AppBskyNotificationDefs.ActivitySubscription;
    }) => {
      if (!agent?.session) {
        throw new Error('Not authenticated');
      }
      await agent.app.bsky.notification.putActivitySubscription({
        subject: profile.did,
        activitySubscription,
      });
      return { profile, activitySubscription };
    },
    onMutate: ({ profile, activitySubscription }) => {
      updateProfileActivitySubscriptionInCache(
        queryClient,
        profile.did,
        activitySubscription,
      );
      upsertActivitySubscriptionInCache(
        queryClient,
        profile,
        activitySubscription,
      );
      return { profileDid: profile.did };
    },
    onSuccess: ({ profile, activitySubscription }) => {
      updateProfileActivitySubscriptionInCache(
        queryClient,
        profile.did,
        activitySubscription,
      );
      upsertActivitySubscriptionInCache(
        queryClient,
        profile,
        activitySubscription,
      );
    },
    onError: (_error, _vars, context) => {
      if (context?.profileDid) {
        queryClient.invalidateQueries({
          queryKey: ['profile', context.profileDid],
        });
      }
      queryClient.invalidateQueries({
        queryKey: RQKEY_ACTIVITY_SUBSCRIPTIONS,
      });
    },
  });
}

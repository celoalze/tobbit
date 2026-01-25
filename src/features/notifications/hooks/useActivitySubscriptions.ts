import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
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

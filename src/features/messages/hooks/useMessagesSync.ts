import { useEffect, useRef } from 'react';
import { usePathname } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { useAppForeground } from '@/core/hooks/useAppForeground';
import { startPolling, type PollingState } from '@/core/utils/polling';
import { chatApi } from '@/features/messages/api/chatApi';
import { applyMessageLogs, type MessageLogEvent } from '@/features/messages/utils/applyMessageLogs';

export function useMessagesSync() {
  const { agent, session } = useSession();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const foreground = useAppForeground();
  const ownerDid = session?.did;
  const state = useRef<{ owner?: string; initialized: boolean; cursor?: string; polling: PollingState }>({ initialized: false, polling: { failures: 0, retryAt: 0 } });
  const match = pathname.replace(/\/\([^/]+\)/g, '').match(/^\/messages\/([^/]+)$/);
  const inConversation = !!match && !['requests', 'new'].includes(match[1]);
  const intervalMs = inConversation ? 5000 : 15000;

  useEffect(() => {
    if (state.current.owner !== ownerDid) state.current = { owner: ownerDid, initialized: false, polling: { failures: 0, retryAt: 0 } };
    if (!agent || !ownerDid || !foreground) return;
    const worker = startPolling(async signal => {
      const response = await chatApi.getLog(agent, { cursor: state.current.cursor }, signal);
      if (signal.aborted || state.current.owner !== ownerDid) return;
      if (!state.current.initialized) {
        if (!response.cursor) throw new Error('Missing chat log cursor');
        state.current.cursor = response.cursor;
        state.current.initialized = true;
        return;
      }
      // Bootstrap uses the server cursor; deltas advance only through consumed
      // revisions, following the upstream chat event-bus contract.
      let revision = state.current.cursor;
      const events: MessageLogEvent[] = [];
      for (const event of response.logs) {
        if ('rev' in event && typeof event.rev === 'string' && (!revision || event.rev > revision)) {
          revision = event.rev;
          events.push(event as MessageLogEvent);
        }
      }
      applyMessageLogs(queryClient, events);
      state.current.cursor = revision;
    }, { intervalMs, state: state.current.polling });
    return () => worker.stop();
  }, [agent, ownerDid, foreground, intervalMs, queryClient]);
}

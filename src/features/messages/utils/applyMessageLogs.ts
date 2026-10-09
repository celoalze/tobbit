import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { ChatBskyConvoDefs } from '@atproto/api';
import type { chatApi } from '@/features/messages/api/chatApi';

type MessagesPage = Awaited<ReturnType<typeof chatApi.getMessages>>;

type Message = (ChatBskyConvoDefs.MessageView | ChatBskyConvoDefs.DeletedMessageView) & { $type: string };
export interface MessageLogEvent {
  $type: string;
  rev?: string;
  convoId?: string;
  message?: Message;
}

/** Coalesce invalidations once per log batch, keeping immediate message insertion. */
export function applyMessageLogs(queryClient: QueryClient, logs: readonly MessageLogEvent[]): void {
  let conversations = false;
  let unread = false;
  let requests = false;
  const details = new Set<string>();
  const affected = new Set<string>();
  const inserted = new Set<string>();
  const needsRefetch = new Set<string>();

  for (const event of logs) {
    const type = event.$type;
    const convoId = event.convoId;
    if (type.includes('logCreateMessage')) {
      conversations = unread = true;
      if (!convoId) continue;
      affected.add(convoId);
      const message = event.message;
      if (message?.id) {
        let applied = false;
        queryClient.setQueryData<InfiniteData<MessagesPage>>(['messages', 'convo', convoId], old => {
          if (!old?.pages.length) return old;
          applied = true;
          if (old.pages.some(page => page.messages.some(item => 'id' in item && item.id === message.id))) return old;
          const pages = [...old.pages];
          pages[0] = { ...pages[0], messages: [message, ...pages[0].messages] };
          return { ...old, pages };
        });
        if (applied) inserted.add(convoId);
      }
    } else if (type.includes('logDeleteMessage') || type.includes('logRead')) {
      conversations = true;
      if (type.includes('logRead')) unread = true;
      if (convoId) { affected.add(convoId); needsRefetch.add(convoId); }
    } else if (['logAccept', 'logLeave', 'logBeginConvo'].some(name => type.includes(name))) {
      conversations = unread = requests = true;
    } else if (['logMuteConvo', 'logUnmuteConvo', 'logLockConvo', 'logUnlockConvo',
      'logAddMember', 'logRemoveMember', 'logMemberJoin', 'logMemberLeave', 'logEditGroup',
      'JoinLink', 'JoinRequest'].some(name => type.includes(name))) {
      conversations = unread = requests = true;
      if (convoId) { details.add(convoId); affected.add(convoId); needsRefetch.add(convoId); }
    } else if (type.includes('logAddReaction') || type.includes('logRemoveReaction')) {
      if (convoId) { affected.add(convoId); needsRefetch.add(convoId); }
    }
  }
  if (conversations) void queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
  if (unread) void queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
  if (requests) void queryClient.invalidateQueries({ queryKey: ['messages', 'requests'] });
  for (const convoId of details) {
    void queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', convoId] });
    void queryClient.invalidateQueries({ queryKey: ['messages', 'convo-members', convoId] });
  }
  for (const convoId of affected) {
    void queryClient.invalidateQueries({ queryKey: ['messages', 'convo', convoId],
      refetchType: inserted.has(convoId) && !needsRefetch.has(convoId) ? 'none' : 'active' });
  }
}

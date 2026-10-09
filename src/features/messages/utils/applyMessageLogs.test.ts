import { QueryClient } from '@tanstack/react-query';
import { applyMessageLogs, type MessageLogEvent } from '@/features/messages/utils/applyMessageLogs';

const message = { $type: 'chat.bsky.convo.defs#messageView' as const, id: 'message-1', rev: '1', text: 'hello',
  sender: { did: 'did:plc:author' }, sentAt: '2026-10-09T12:00:00Z' };
const create: MessageLogEvent = { $type: 'chat.bsky.convo.defs#logCreateMessage', convoId: 'one', message };

describe('message log cache application', () => {
  let client: QueryClient;
  beforeEach(() => { client = new QueryClient(); });
  afterEach(() => client.clear());
  it('inserts messages once and avoids thread refetch when the cache is complete', () => {
    client.setQueryData(['messages', 'convo', 'one'], { pages: [{ messages: [] }], pageParams: [undefined] });
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    applyMessageLogs(client, [create, create]);
    expect(client.getQueryData(['messages', 'convo', 'one'])).toEqual({ pages: [{ messages: [message] }], pageParams: [undefined] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['messages', 'convo', 'one'], refetchType: 'none' });
    expect(invalidate.mock.calls.filter(([opts]) => opts?.queryKey?.[1] === 'conversations')).toHaveLength(1);
  });
  it('refetches a thread when a delete follows a create in the same batch', () => {
    client.setQueryData(['messages', 'convo', 'one'], { pages: [{ messages: [] }], pageParams: [undefined] });
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    applyMessageLogs(client, [create, { $type: 'chat.bsky.convo.defs#logDeleteMessage', convoId: 'one' }]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['messages', 'convo', 'one'], refetchType: 'active' });
  });
  it('refetches when no thread cache exists and scopes group updates to affected conversations', () => {
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    applyMessageLogs(client, [create, { $type: 'chat.bsky.convo.defs#logEditGroup', convoId: 'two' }]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['messages', 'convo', 'one'], refetchType: 'active' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['messages', 'convo-details', 'two'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['messages', 'convo-details'] });
  });
});

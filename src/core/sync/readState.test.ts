import type { BskyAgent } from '@atproto/api';
import { loadReadStateGlobal, loadReadStateRecord } from '@/core/sync/readState';

jest.mock('@/core/config', () => ({ APP_ID: 'tobbit' }));
jest.mock('@/core/services/LoggerService', () => ({ LoggerService: { warn: jest.fn(), error: jest.fn() } }));

describe('read state worker requests', () => {
  const getRecord = jest.fn();
  const agent = { session: { did: 'did:plc:owner' }, com: { atproto: { repo: { getRecord } } } } as unknown as BskyAgent;
  beforeEach(() => getRecord.mockReset());
  it('propagates upstream errors for workers rather than returning empty state', async () => {
    getRecord.mockRejectedValue(new Error('offline'));
    const signal = new AbortController().signal;
    await expect(loadReadStateGlobal(agent, signal)).rejects.toThrow('offline');
    await expect(loadReadStateRecord(agent, signal)).rejects.toThrow('offline');
    expect(getRecord.mock.calls[0][1]).toEqual({ signal });
  });
  it('treats missing records as empty, preserving compatibility with new accounts', async () => {
    getRecord.mockRejectedValue({ status: 404 });
    await expect(loadReadStateRecord(agent, new AbortController().signal)).resolves.toEqual({ state: { channels: {} } });
  });
  it('does not return partial shards after one of them fails', async () => {
    getRecord.mockImplementation(async ({ rkey }: { rkey: string }) => {
      if (rkey === 'shard-1') throw new Error('partial outage');
      return { data: { value: { channels: { 'did:plc:author': { lastRead: '2026-10-09T12:00:00Z', lastReadUri: 'uri' } } } } };
    });
    await expect(loadReadStateRecord(agent, new AbortController().signal)).rejects.toThrow('partial outage');
  });
});

import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useInboxLiveSync } from '@/features/inbox/hooks/useInboxLiveSync';
import { useAppForeground } from '@/core/hooks/useAppForeground';

jest.mock('@/core/hooks/useAppForeground', () => ({ useAppForeground: jest.fn() }));
const foreground = jest.mocked(useAppForeground);

describe('inbox live sync lifecycle', () => {
  let renderer: ReactTestRenderer;
  let owner: string;
  let task: jest.Mock<Promise<void>, [AbortSignal]>;
  function Probe() { useInboxLiveSync(true, owner, task); return null; }
  const advance = async (ms: number) => { await act(async () => { await jest.advanceTimersByTimeAsync(ms); }); };
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    foreground.mockReturnValue(true);
    owner = 'owner-a'; task = jest.fn().mockResolvedValue(undefined);
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    jest.restoreAllMocks(); jest.useRealTimers();
  });
  async function mount() { await act(async () => { renderer = create(<Probe />); }); await advance(0); }
  it('uses the latest callback without resetting the interval on rerenders', async () => {
    await mount(); const first = task;
    await advance(30000);
    task = jest.fn().mockResolvedValue(undefined);
    await act(async () => renderer.update(<Probe />));
    await advance(29999); expect(task).not.toHaveBeenCalled();
    await advance(1); expect(task).toHaveBeenCalledTimes(1); expect(first).toHaveBeenCalledTimes(1);
  });
  it('aborts pending work on background and starts a new owner independently', async () => {
    task.mockImplementation(() => new Promise(() => {}));
    await mount(); const signal = task.mock.calls[0][0];
    foreground.mockReturnValue(false);
    await act(async () => renderer.update(<Probe />));
    expect(signal.aborted).toBe(true);
    await advance(60000); expect(task).toHaveBeenCalledTimes(1);
    owner = 'owner-b'; foreground.mockReturnValue(true);
    task = jest.fn().mockResolvedValue(undefined);
    await act(async () => renderer.update(<Probe />));
    await advance(0); expect(task).toHaveBeenCalledTimes(1);
  });
  it('preserves Retry-After across background/resume but resets for another account', async () => {
    task.mockRejectedValue({ headers: { 'retry-after': '300' } });
    await mount();
    foreground.mockReturnValue(false); await act(async () => renderer.update(<Probe />));
    foreground.mockReturnValue(true); await act(async () => renderer.update(<Probe />));
    await advance(299000); expect(task).toHaveBeenCalledTimes(1);
    owner = 'owner-b'; await act(async () => renderer.update(<Probe />));
    await advance(0); expect(task).toHaveBeenCalledTimes(2);
  });
});

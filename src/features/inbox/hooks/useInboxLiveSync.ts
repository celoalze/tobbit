import { useEffect, useRef } from 'react';
import { useAppForeground } from '@/core/hooks/useAppForeground';
import { startPolling, type PollingState } from '@/core/utils/polling';
import { mergedAbortWithTimeout } from '@/core/utils/concurrency';

export function useInboxLiveSync(enabled: boolean, identity: string, task: (signal: AbortSignal) => Promise<void>) {
  const foreground = useAppForeground();
  const latestTask = useRef(task);
  latestTask.current = task;
  const policy = useRef<{ identity: string; state: PollingState }>({ identity, state: { failures: 0, retryAt: 0 } });
  useEffect(() => {
    if (policy.current.identity !== identity) policy.current = { identity, state: { failures: 0, retryAt: 0 } };
    if (!enabled || !foreground) return;
    const worker = startPolling(async signal => {
      const request = mergedAbortWithTimeout(10000, signal);
      try { await latestTask.current(request.signal); }
      finally { request.abort(); request.cleanup(); }
    }, { intervalMs: 60000, state: policy.current.state });
    return () => worker.stop();
  }, [enabled, foreground, identity]);
}

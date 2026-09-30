import { useCallback, useState } from 'react';
import { useSession } from '@/core/state/session';
import { STARTER_PACKS } from '@/features/inbox/data/starterPacks';
import { PriorityLimiter } from '@/core/utils/concurrency';
import { queryClient } from '@/core/state/queryClient';
import { queryKeys } from '@/core/state/queryKeys';

const limiter = new PriorityLimiter();

/** Follow em lote com concorrência limitada — onboarding 1-tap. */
export function useStarterPacks() {
  const { agent, session } = useSession();
  const [pending, setPending] = useState(false);
  const [donePacks, setDonePacks] = useState<string[]>([]);

  const followPack = useCallback(
    async (packId: string) => {
      const pack = STARTER_PACKS.find((p) => p.id === packId);
      if (!pack || !agent || !session?.did) return { ok: 0, fail: 0 };
      setPending(true);
      let ok = 0;
      let fail = 0;
      await Promise.all(
        pack.handles.map((handle) =>
          limiter.run(async () => {
            try {
              // resolveHandle -> DID -> follow (idempotente: ignora já-seguido)
              const clean = handle.replace(/^@/, '');
              const res = await (agent as any).resolveHandle({ handle: clean });
              const did = res?.data?.did;
              if (!did) {
                fail += 1;
                return;
              }
              await (agent as any).follow(did);
              ok += 1;
            } catch {
              fail += 1;
            }
          }, 'low'),
        ),
      );
      setPending(false);
      setDonePacks((prev) => (prev.includes(packId) ? prev : [...prev, packId]));
      // Invalida follows + heads para o RSS re-bootstrappar com os novos DIDs
      queryClient.invalidateQueries({ queryKey: queryKeys.follows(session.did) });
      queryClient.invalidateQueries({ queryKey: queryKeys.channelHeads(session.did) });
      return { ok, fail };
    },
    [agent, session?.did],
  );

  const followDefaultPacks = useCallback(async () => {
    for (const id of ['tech', 'news']) {
      await followPack(id);
    }
  }, [followPack]);

  return { packs: STARTER_PACKS, followPack, followDefaultPacks, pending, donePacks };
}

/** Persist only explicitly account-scoped preferences; feeds and viewer data stay in memory. */
export function shouldPersistQuery(query: { queryKey: readonly unknown[]; state: { status: string } }): boolean {
  return query.state.status === 'success' && query.queryKey[0] === 'preferences' &&
    typeof query.queryKey[1] === 'string' && query.queryKey[1].startsWith('did:');
}

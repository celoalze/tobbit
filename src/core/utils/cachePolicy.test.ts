import { shouldPersistQuery } from '@/core/utils/cachePolicy';

describe('query persistence boundaries', () => {
  it('allows account-scoped successful preferences only', () => {
    expect(shouldPersistQuery({ queryKey: ['preferences', 'did:plc:one'], state: { status: 'success' } })).toBe(true);
    for (const key of [['preferences'], ['profile', 'did:plc:one'], ['messages', 'one'], ['feed', 'one'], ['preferences', 'anon']]) {
      expect(shouldPersistQuery({ queryKey: key, state: { status: 'success' } })).toBe(false);
    }
    expect(shouldPersistQuery({ queryKey: ['preferences', 'did:plc:one'], state: { status: 'error' } })).toBe(false);
  });
});

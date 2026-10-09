import { isChannelUpdate } from '@/core/utils/feedPolicy';

describe('shared channel policy', () => {
  it('rejects missing posts, malformed embeds and replies on both surfaces', () => {
    expect(isChannelUpdate({})).toBe(false);
    expect(isChannelUpdate({ post: { embed: { unexpected: true } } })).toBe(false);
    expect(isChannelUpdate({ post: { record: { reply: {} } } })).toBe(false);
    expect(isChannelUpdate({ post: { record: {} }, reply: {} })).toBe(false);
  });
});

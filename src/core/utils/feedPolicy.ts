/** Shared client/BFF policy: channels contain original updates, never replies or quotes. */
export interface ChannelFeedItem {
  post?: { record?: unknown; embed?: unknown };
  reply?: unknown;
  reason?: unknown;
}

const supportedEmbeds = new Set([
  'app.bsky.embed.external#view', 'app.bsky.embed.images#view',
  'app.bsky.embed.gallery#view', 'app.bsky.embed.video#view',
]);

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : undefined;
}

export function channelEmbedType(post: NonNullable<ChannelFeedItem['post']>): string | undefined {
  const record = object(post.record);
  const embed = object(post.embed ?? record?.embed);
  return typeof embed?.$type === 'string' ? embed.$type : undefined;
}

export function isChannelPost(post: ChannelFeedItem['post']): boolean {
  if (!post) return false;
  const record = object(post.record);
  const embed = post.embed ?? record?.embed;
  if (!embed) return true;
  const type = channelEmbedType(post);
  return type !== undefined && supportedEmbeds.has(type);
}

export function isChannelUpdate(item: ChannelFeedItem | null | undefined): boolean {
  if (!item || typeof item !== 'object') return false;
  const record = object(item.post?.record);
  const reason = object(item.reason);
  if (item.reply || record?.reply || reason?.$type === 'app.bsky.feed.defs#reasonRepost') return false;
  return isChannelPost(item.post);
}

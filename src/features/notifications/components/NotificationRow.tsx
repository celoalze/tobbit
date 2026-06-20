import React, { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { useTheme } from '@/design/theme';
import { ImageSource } from 'expo-image';
import { formatDate } from '@/core/utils/format';
import { AppText } from '@/design/components/typography/AppText';
import { List } from '@/design/components/lists/Lists';
import { View } from 'react-native';
import { AppNotification } from '../hooks/useNotifications';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { extractPostId, getPostPath, getProfilePath } from '@/core/config';

interface Props {
  notification: AppNotification;
}

const ACTION_TEXT: Record<string, string> = {
  like: ' liked your post',
  repost: ' reposted your post',
  follow: ' started following you',
  mention: ' mentioned you',
  reply: ' replied to your post',
  quote: ' quoted your post',
  'subscribed-post': ' posted',
};

const NotificationRow = ({ notification }: Props) => {
  const theme = useTheme();
  const router = useRouter();

  const getActionText = () => {
    return ACTION_TEXT[notification.reason];
  };

  const handlePress = () => {
    if (notification.reason === 'follow') {
      router.push(getProfilePath(notification.author.handle) as any);
    } else {
      let targetUri = notification.uri;
      if (['like', 'repost'].includes(notification.reason) && notification.reasonSubject) {
        targetUri = notification.reasonSubject;
      }

      if (targetUri) {
        const targetPost = notification.post;
        const handle = targetPost?.author?.handle;
        const postId = targetPost?.uri ? extractPostId(targetPost.uri) : '';
        if (handle && postId) {
          router.push(getPostPath(handle, postId) as any);
          return;
        }
        router.push(`/post/${encodeURIComponent(targetUri)}` as any);
      }
    }
  };

  const actionText = getActionText();
  if (!actionText) return null;

  const titleNode = (
    <AppText variant="body" style={{ color: theme.colors.textPrimary }}>
      <AppText style={{ fontWeight: 'bold' }}>{notification.author.displayName || notification.author.handle}</AppText>
      <AppText style={{ color: theme.colors.textSecondary }}>{actionText}</AppText>
      <AppText style={{ color: theme.colors.textSecondary, fontSize: fontSize.xs }}> • {formatDate(notification.indexedAt)}</AppText>
    </AppText>
  );

  // Logic to determine what to show in the bottom slot
  const bottomContent = useMemo(() => {
    const post = notification.post;
    if (!post) return null;

    // For replies/mentions/quotes, show the content of the notification itself (which is a post)
    if (['reply', 'mention', 'quote', 'subscribed-post'].includes(notification.reason)) {
      const text = (post.record as any).text;
      if (!text) return null;
      return (
        <AppText variant="body" style={{ color: theme.colors.textSecondary }} numberOfLines={3}>
          {text}
        </AppText>
      );
    }

    // For likes/reposts, show a snippet of the post that was liked (subject)
    if (['like', 'repost'].includes(notification.reason)) {
      const text = (post.record as any).text;
      if (!text) return null;
      return (
        <AppText variant="body" style={{ color: theme.colors.textSecondary }} numberOfLines={2}>
          "{text}"
        </AppText>
      );
    }

    return null;
  }, [notification, theme]);

  // Extract media thumbnail
  const mediaInfo = useMemo(() => {
    const post = notification.post;
    if (!post || !post.embed) return null;

    const embed = post.embed;
    let thumb: string | undefined;
    let isVideo = false;

    // Images
    if (embed.$type === 'app.bsky.embed.images#view') {
      thumb = embed.images?.[0]?.thumb;
    }
    // Gallery
    else if (embed.$type === 'app.bsky.embed.gallery#view') {
      thumb = embed.items?.[0]?.thumbnail;
    }
    // Video
    else if (embed.$type === 'app.bsky.embed.video#view') {
      thumb = embed.thumbnail;
      isVideo = true;
    }
    // External (Link card with thumb)
    else if (embed.$type === 'app.bsky.embed.external#view') {
      thumb = embed.external?.thumb;
    }
    // Record with Media (Quote with media or media with quote)
    else if (embed.$type === 'app.bsky.embed.recordWithMedia#view') {
      const media = embed.media;
      if (media.$type === 'app.bsky.embed.images#view') {
        thumb = media.images?.[0]?.thumb;
      } else if (media.$type === 'app.bsky.embed.gallery#view') {
        thumb = media.items?.[0]?.thumbnail;
      } else if (media.$type === 'app.bsky.embed.video#view') {
        thumb = media.thumbnail;
        isVideo = true;
      }
    }

    if (!thumb) return null;

    // Optimization: For images, use 'avatar_thumbnail' (128x128) instead of 'feed_thumbnail' (larger)
    let optimized: string | undefined;
    if (!isVideo && thumb.includes('/feed_thumbnail/')) {
      optimized = thumb.replace('/feed_thumbnail/', '/avatar_thumbnail/');
    }

    return { original: thumb, optimized, isVideo };
  }, [notification]);

  const renderMediaRight = () => {
    if (!mediaInfo || !mediaInfo.original) return undefined;

    // Using size="md" (56px) for standard appearance
    const SIZE = 56;

    return (
      <View style={{ position: 'relative', width: SIZE, height: SIZE }}>
        <List.Image
          source={(mediaInfo.optimized ? [
            { uri: mediaInfo.optimized },
            { uri: mediaInfo.original }
          ] : { uri: mediaInfo.original }) as ImageSource}
          contentFit="cover"
          size="md"
          variant="rounded"
        // Remove manual width/height/borderRadius as they come from props/defaults
        />
        {mediaInfo.isVideo && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.3)',
            borderRadius: 8 // Match standard rounded variant
          }}>
            <List.Icon name="play-circle" size={24} color="#FFFFFF" />
          </View>
        )}
      </View>
    );
  };

  return (
    <List.Item
      title={titleNode}
      // description is now integrated into title or blank, using bottom for content
      left={(
        <List.Avatar
          src={notification.author.avatar ?? undefined}
          name={notification.author.displayName || notification.author.handle}
          size={40}
        />
      )}
      right={renderMediaRight()}
      bottom={bottomContent}
      style={{ backgroundColor: theme.colors.background }}
      align="flex-start" // Align content to top for multi-line
      onPress={handlePress}
    />
  );
};

export default React.memo(NotificationRow);

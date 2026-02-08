import { AppBskyFeedDefs, RichText } from '@atproto/api';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  View,
  Modal,
  useWindowDimensions,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { IconButton } from '@/design/components/buttons';
import { Avatar } from '@/design/components/icons';
import { TouchableRipple } from '@/design/components/buttons';

import { useSession } from '@/core/state/session';
import type { AppTheme } from '@/design/theme/types';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { VideoView } from 'expo-video';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { File } from 'expo-file-system';
import { MAX_IMAGE_SIZE_BYTES, MAX_VIDEO_SIZE_BYTES } from '@/core/config';

import { Stack } from '@/design/components/lists';
import { Row } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button, TextField } from '@/design/components';
import { Icon } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';

interface ComposerProps {
  visible: boolean;
  onClose: () => void;
  replyTo?: AppBskyFeedDefs.FeedViewPost;
  quote?: AppBskyFeedDefs.FeedViewPost;
  onPost: () => void;
}

const MAX_CHARACTERS = 300;

const Composer = ({ visible, onClose, replyTo, quote, onPost }: ComposerProps) => {
  const { t } = useTranslation();
  const theme = useTheme<AppTheme>();
  const { agent, session } = useSession();
  const [text, setText] = useState('');

  // Selected media
  const [images, setImages] = useState<Array<{ uri: string; mimeType: string }>>([]);
  const [videos, setVideos] = useState<Array<{ uri: string; mimeType: string; thumbnail?: string }>>([]);

  // Supported video MIME types according to Bluesky docs
  const SUPPORTED_VIDEO_MIME_TYPES = [
    'video/mp4',
    'video/mpeg',
    'video/webm',
    'video/quicktime', // .mov files
  ];

  // Opens the native/gallery picker and stores the selected image
  const pickMedia = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 1,
      });
      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        const file = new File(asset.uri);
        const fileSize = file.size;
        if (asset.mimeType?.startsWith('video')) {
          // Validate video format
          if (!SUPPORTED_VIDEO_MIME_TYPES.includes(asset.mimeType)) {
            Alert.alert(t('video.videoNotSupported'));
            return;
          }
          // Validate video size
          if (fileSize > MAX_VIDEO_SIZE_BYTES) {
            Alert.alert(t('video.videoTooLarge'));
            return;
          }

          let thumbnail: string | undefined;
          try {
            const { uri: thumb } = await VideoThumbnails.getThumbnailAsync(asset.uri, { time: 0 });
            thumbnail = thumb;
          } catch (e) {
            console.warn('Failed to generate video thumbnail', e);
          }
          setVideos(prev => [...prev, { uri: asset.uri, mimeType: asset.mimeType!, thumbnail }]);
        } else {
          // Validate image size
          if (fileSize > MAX_IMAGE_SIZE_BYTES) {
            Alert.alert(t('media.imageTooLarge'));
            return;
          }
          setImages(prev => [...prev, { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' }]);
        }
      }
    } catch (err) {
      console.warn('Image picker error', err);
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeVideo = (index: number) => {
    setVideos(prev => prev.filter((_, i) => i !== index));
  };

  // Fetch logged-in user profile to display avatar
  const { data: myProfile } = useQuery({
    queryKey: ['my-profile', session?.handle],
    queryFn: async () => {
      if (!agent || !session?.handle) return null;
      const { data } = await agent.getProfile({ actor: session.handle });
      return data;
    },
    enabled: !!agent && !!session?.handle,
    placeholderData: () => {
      if (!session?.handle) return undefined;
      return queryClient.getQueryData(['profile', session.handle]);
    },
    keepPreviousData: true,
    onSuccess: (data) => upsertProfileCache(data),
  });
  const [isPosting, setIsPosting] = useState(false);
  const { width } = useWindowDimensions();
  const isDesktop = width > 1024;
  const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
  const composerFontSize = Math.round(fontSize.mdPlus * fontScaleMultiplier);

  const remaining = MAX_CHARACTERS - text.length;

  const handlePost = async () => {
    if (!agent || isPosting || text.trim().length === 0) return;
    setIsPosting(true);
    try {
      const richText = new RichText({ text });
      await richText.detectFacets(agent);

      const post: {
        text: string;
        facets?: any[];
        reply?: any;
        embed?: any;
        createdAt: string;
      } = {
        text: richText.text,
        facets: richText.facets,
        createdAt: new Date().toISOString(),
      };

      if (replyTo) {
        const parent = {
          uri: replyTo.post.uri,
          cid: replyTo.post.cid,
        };
        post.reply = {
          root: replyTo.post.uri,
          parent,
        };
      }

      // Attach selected media
      if (videos.length) {
        // Only first video supported for now
        const vid = videos[0];
        const res = await fetch(vid.uri);
        const blob = await res.blob();
        const upload = await agent.uploadBlob(blob, { encoding: vid.mimeType });
        post.embed = {
          $type: 'app.bsky.embed.video',
          video: upload.data.blob,
          alt: '',
        };
      } else if (images.length) {
        const imgs = await Promise.all(images.map(async img => {
          const res = await fetch(img.uri);
          const blob = await res.blob();
          const upload = await agent.uploadBlob(blob, { encoding: img.mimeType });
          return { image: upload.data.blob, alt: '' };
        }));
        post.embed = { $type: 'app.bsky.embed.images', images: imgs };
      }

      if (quote) {
        post.embed = {
          $type: 'app.bsky.embed.record',
          record: {
            uri: quote.post.uri,
            cid: quote.post.cid,
          },
        };
      }

      await agent.post(post);
      // Ensure feeds (including inbox/following) reflect the new post order.
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      onPost();
      onClose();
    } catch (error) {
      console.error('Failed to post:', error);
    } finally {
      setIsPosting(false);
      setText('');
    }
  };

  const header = (
    <Row align="center" style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.outlineVariant }}>
      <IconButton
        icon="DismissIcon"
        size={24}
        onPress={onClose}
      />
      <AppText variant="h3">{t('composer.newPost')}</AppText>
    </Row>
  );

  const content = (
    <Stack style={{ flex: 1, padding: spacing.md }} gap="md">
      <Row align="flex-start" gap="md">
        <Avatar
          size={40}
          uri={myProfile?.avatar}
          fallbackIcon="account"
        />
        <TextField
          placeholder={t('composer.placeholder')}
          placeholderTextColor={theme.colors.textSecondary}
          multiline
          value={text}
          onChangeText={setText}
          maxLength={MAX_CHARACTERS}
          autoFocus
          variant="filled"
          containerStyle={{ flex: 1 }}
          fieldStyle={{
            backgroundColor: 'transparent',
            borderWidth: 0,
            paddingHorizontal: 0,
            paddingVertical: 0,
            minHeight: 120,
          }}
          inputStyle={{
            flex: 1,
            fontSize: composerFontSize,
            lineHeight: Math.round(composerFontSize * 1.4),
            color: theme.colors.textPrimary,
            textAlignVertical: 'top',
            outlineStyle: 'none',
          } as any}
        />
      </Row>

      {/* Image Previews */}
      {images.length > 0 && (
        <Row style={{ flexWrap: 'wrap' }} gap="sm">
          {images.slice(0, 4).map((img, idx) => (
            <View key={idx} style={{ position: 'relative', width: 72, height: 72 }}>
              <Image source={{ uri: img.uri }} style={{ width: '100%', height: '100%', borderRadius: 8 }} />
              <TouchableOpacity
                style={{ position: 'absolute', top: -8, right: -8, backgroundColor: theme.colors.surface, borderRadius: 12 }}
                onPress={() => removeImage(idx)}
              >
                <Icon name="close" size="xs" color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
          ))}
        </Row>
      )}

      {/* Video Previews */}
      {videos.length > 0 && (
        <Row style={{ flexWrap: 'wrap' }} gap="sm">
          {videos.slice(0, 4).map((vid, idx) => (
            <View key={`video-${idx}`} style={{ position: 'relative', width: 72, height: 72 }}>
              {Platform.OS === 'web' ? (
                <>
                  {vid.thumbnail ? (
                    <Image source={{ uri: vid.thumbnail }} style={{ width: '100%', height: '100%', borderRadius: 8 }} />
                  ) : (
                    <View style={{ width: '100%', height: '100%', borderRadius: 8, backgroundColor: theme.colors.surface }} />
                  )}
                  <View style={{ position: 'absolute', top: '50%', left: '50%', transform: [{ translateX: -12 }, { translateY: -12 }] }}>
                    <Icon name="video" size="md" color={theme.colors.textSecondary} />
                  </View>
                </>
              ) : (
                <VideoView
                  source={{ uri: vid.uri }}
                  style={{ width: '100%', height: '100%', borderRadius: 8 }}
                  isMuted
                  useNativeControls={false}
                />
              )}
              <TouchableOpacity
                style={{ position: 'absolute', top: -8, right: -8, backgroundColor: theme.colors.surface, borderRadius: 12 }}
                onPress={() => removeVideo(idx)}
              >
                <Icon name="close" size="xs" color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
          ))}
        </Row>
      )}

      <Stack style={{ marginTop: 'auto' }} gap="sm">
        <Row align="center" gap="xs" style={{ paddingHorizontal: spacing.sm }}>
          <Icon name="earth" size="xs" color={theme.colors.textSecondary} />
          <AppText variant="caption" color={theme.colors.textSecondary}>{t('composer.anybody')}</AppText>
        </Row>

        <View style={{ height: 1, backgroundColor: theme.colors.outline, marginVertical: spacing.xs }} />

        <Row align="center" justify="space-between">
          <Row gap="xs">
            <IconButton icon="ImageIcon" size={24} onPress={pickMedia} />
            <IconButton icon="CameraIcon" size={24} onPress={() => { }} />
            {isDesktop && (
              <IconButton icon="EmojiIcon" size={24} onPress={() => { }} />
            )}
          </Row>

          <Row align="center" gap="md">
            <AppText color={text.length > MAX_CHARACTERS ? theme.colors.error : theme.colors.textSecondary}>
              {remaining}
            </AppText>
            <Button
              variant="primary"
              size="md"
              label={t('composer.post')}
              onPress={handlePost}
              loading={isPosting}
              disabled={isPosting || text.trim().length === 0 || text.length > MAX_CHARACTERS}
            />
          </Row>
        </Row>
      </Stack>
    </Stack>
  );

  // If on desktop, wrapping in a center modal style
  // If mobile, fullscreen
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={!isDesktop}
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        backgroundColor: isDesktop ? theme.colors.scrim : theme.colors.background,
        justifyContent: isDesktop ? 'center' : 'flex-start',
        alignItems: isDesktop ? 'center' : 'stretch'
      }}>
        <View style={{
          width: isDesktop ? 600 : '100%',
          height: isDesktop ? 'auto' : '100%',
          maxHeight: isDesktop ? '90%' : '100%',
          backgroundColor: theme.colors.background,
          borderRadius: isDesktop ? 8 : 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {header}
          {content}
        </View>
      </View>
    </Modal>
  );
};

export default Composer;

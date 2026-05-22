import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components/typography/AppText';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { useState, useMemo } from 'react';

/**
 * Global Avatar component that standardises avatar rendering across the entire app.
 * Uses expo-image for efficient image loading with fallback to initials or icon.
 */
export interface GlobalAvatarProps {
  /** Remote image URL for the avatar */
  uri?: string | null;
  /** Single-character label to show when uri is not provided */
  label?: string;
  /** Size of the avatar */
  size?: number | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
  /** Disable proxy URL transformation */
  disableProxy?: boolean;
  /** Custom style */
  style?: StyleProp<ViewStyle>;
  /** Fallback icon name when no uri or label */
  fallbackIcon?: string;
  /** Spread remaining props */
  [key: string]: any;
}

const Avatar: React.FC<GlobalAvatarProps> & {
  Image: React.FC<any>;
  Text: React.FC<any>;
  Icon: React.FC<any>;
} = ({
  uri,
  label,
  size = 'md',
  disableProxy = false,
  style,
  fallbackIcon = 'account',
  ...rest
}) => {
    const theme = useTheme();

    const pixelSize = useMemo(() => {
      if (typeof size === 'number') return size;
      switch (size) {
        case 'xs': return 24;
        case 'sm': return 32;
        case 'md': return 40;
        case 'lg': return 56;
        case 'xl': return 80;
        case 'xxl': return 120;
        default: return 40;
      }
    }, [size]);

    // Compute the thumbnail proxy uri if applicable
    const proxiedUri = useMemo(() => {
      if (!uri || disableProxy) return uri ?? undefined;
      if (uri.includes('/img/avatar_thumbnail/')) return uri;
      // Common Bluesky proxy replacements
      if (uri.includes('/img/avatar/plain/')) {
        return uri.replace('/img/avatar/plain/', '/img/avatar_thumbnail/plain/');
      }
      return uri
        .replace('/img/avatar/', '/img/avatar_thumbnail/plain/')
        .replace('/img/feed_fullsize/', '/img/avatar_thumbnail/plain/');
    }, [uri, disableProxy]);

    const [failedLoad, setFailedLoad] = useState(false);

    const effectiveUri = failedLoad ? uri ?? undefined : proxiedUri;

    const containerStyle: StyleProp<ViewStyle> = [
      {
        width: pixelSize,
        height: pixelSize,
        borderRadius: pixelSize / 2,
        backgroundColor: theme.colors.surface,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      },
      style,
    ];

    if (effectiveUri) {
      return (
        <View style={containerStyle}>
          <Image
            source={{ uri: effectiveUri }}
            style={styles.image}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
            recyclingKey={effectiveUri}
            onError={() => {
              if (!failedLoad && effectiveUri !== uri) {
                setFailedLoad(true);
              }
            }}
          />
        </View>
      );
    }

    if (label) {
      const initials = label
        .split(' ')
        .map((word) => word[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

      return (
        <View style={containerStyle}>
          <AppText
            style={{
              fontSize: pixelSize * 0.4,
              color: theme.colors.textSecondary,
              fontWeight: '600',
            }}
          >
            {initials}
          </AppText>
        </View>
      );
    }

    return (
      <View style={containerStyle}>
        <Icon
          name={fallbackIcon as IconName}
          size={pixelSize * 0.6}
          color={theme.colors.textSecondary}
        />
      </View>
    );
  };

// Sub-components for backward compatibility
Avatar.Image = ({ source, size = 40, style, onError, ...rest }: any) => {
  const theme = useTheme();
  const recyclingKey = typeof (source as any)?.uri === 'string' ? (source as any).uri : undefined;
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.surface, overflow: 'hidden' }, style]}>
      <Image
        source={source}
        style={styles.image}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={recyclingKey}
        onError={onError}
        {...rest}
      />
    </View>
  );
};

Avatar.Text = ({ label, size = 40, style, ...rest }: any) => {
  const theme = useTheme();
  const initials = label
    ? label.split(' ').map((word: string) => word[0]).slice(0, 2).join('').toUpperCase()
    : '?';
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }, style]}>
      <AppText style={{ fontSize: size * 0.4, color: theme.colors.textSecondary, fontWeight: '600' }}>
        {initials}
      </AppText>
    </View>
  );
};

Avatar.Icon = ({ icon, size = 40, style, ...rest }: any) => {
  const theme = useTheme();
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Icon name={(icon || 'account') as IconName} size={size * 0.6} color={theme.colors.textSecondary} />
    </View>
  );
};

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
});

export default Avatar;

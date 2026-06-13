import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { IconName } from '@/design/tokens/iconography';
import { useTranslation } from 'react-i18next';
import { useRouter, usePathname } from 'expo-router';
import { safeGoBack } from '@/core/utils';
import { AppTheme } from '@/design/theme/types';
import { Row } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { Icon } from '@/design/components/icons';
import { SearchBar } from '@/design/components/search';

export interface HeaderAction {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}

export interface HeaderProps {
  /**
   * Translation key for the header title (i18n support).
   * If provided alongside title, title takes precedence.
   */
  titleKey?: string;
  title?: string;
  subtitle?: string;
  leftContent?: React.ReactNode;
  centerContent?: React.ReactNode;
  leftActions?: HeaderAction[];
  rightContent?: React.ReactNode;
  rightActions?: HeaderAction[];
  showBackButton?: boolean;
  onBackPress?: () => void;
  variant?: 'default' | 'compact' | 'large';
  backgroundColor?: string;
  borderBottom?: boolean;
  searchInput?: {
    placeholder?: string;
    onPress?: () => void;
    value?: string;
    onChangeText?: (text: string) => void;
    onSubmitEditing?: () => void;
    inputRef?: React.RefObject<any>;
  };
}

export function Header({
  titleKey,
  title,
  subtitle,
  leftContent,
  centerContent,
  leftActions = [],
  rightContent,
  rightActions = [],
  showBackButton = false,
  onBackPress,
  variant = 'default',
  backgroundColor,
  borderBottom = false,
  searchInput,
}: HeaderProps) {
  const { theme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  // Resolve title: explicit title takes precedence, then titleKey with i18n
  const resolvedTitle = title || (titleKey ? t(titleKey) : '');

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
    } else {
      safeGoBack(router, undefined, pathname);
    }
  };

  const renderAction = (action: HeaderAction, index: number) => (
    <TouchableOpacity
      key={index}
      onPress={(e) => {
        console.log('HeaderAction pressed:', index);
        action.onPress();
      }}
      disabled={action.disabled}
      accessibilityLabel={action.accessibilityLabel}
      accessibilityRole="button"
      style={{
        padding: theme.spacing.sm,
        opacity: action.disabled ? 0.5 : 1,
        cursor: 'pointer' as any,
      }}
    >
      <Icon name={action.icon} size="xl" color={theme.colors.textPrimary} style={{ pointerEvents: 'none' } as any} />
    </TouchableOpacity>
  );

  const containerHeight = variant === 'large' ? 80 : 56;
  const showBorder = borderBottom && variant !== 'large'; // Usually large headers don't have border immediately? Or maybe they do. Let's stick to prop.

  return (
    <View style={[
      {
        width: '100%',
        backgroundColor: backgroundColor || theme.colors.background,
        borderBottomWidth: borderBottom ? 1 : 0,
        borderBottomColor: theme.colors.border,
      }
    ]}>
      <View style={{ width: '100%', alignSelf: 'center' }}>
        {/* Max width constrain for desktop if needed, though usually handled by Layout/Screen */}

        <Row
          style={[
            styles.container,
            {
              minHeight: variant === 'compact' ? 48 : 56,
            }
          ]}
          justify="space-between"
          align="center"
        >
          {/* Left Section */}
          <Row align="center">
            {showBackButton && (
              <TouchableOpacity
                onPress={handleBack}
                style={{ padding: theme.spacing.sm }}
                accessibilityRole="button"
                accessibilityLabel={t('back')}
              >
                <Icon name="arrow-left" size="xl" color={theme.colors.textPrimary} />
              </TouchableOpacity>
            )}

            {leftActions.map(renderAction)}

            {leftContent && (
              <View>{leftContent}</View>
            )}
          </Row>

          {/* Center Section */}
          <View style={{ flex: 1, justifyContent: 'center' }}>
            {centerContent ? (
              <View style={{ alignItems: 'center' }}>{centerContent}</View>
            ) : (
              <View
                style={{
                  alignItems: 'flex-start',
                  paddingLeft: (showBackButton || leftActions.length > 0 || leftContent) ? 0 : theme.spacing.sm,
                  paddingRight: (rightContent || rightActions.length > 0) ? 0 : theme.spacing.sm,
                }}
              >
                {resolvedTitle && (
                  <AppText
                    variant={variant === 'large' ? 'h1' : 'h4'}
                    numberOfLines={1}
                    color={theme.colors.textPrimary}
                  >
                    {resolvedTitle}
                  </AppText>
                )}
                {subtitle && (
                  <AppText
                    variant="caption"
                    color={theme.colors.textSecondary}
                    numberOfLines={1}
                  >
                    {subtitle}
                  </AppText>
                )}
              </View>
            )}
          </View>

          {/* Right Section */}
          <Row align="center">
            {rightContent}
            {rightActions.map(renderAction)}
          </Row>
        </Row>

        {/* Search Input (Optional) - usually below or inside? Current implementation puts it inside the container view but outside the Appbar.Header. 
            So it's a second row effectively.
        */}
        {searchInput && (() => {
          const searchBar = (
            <SearchBar
              value={searchInput.value || ''}
              onChangeText={searchInput.onChangeText || (() => { })}
              placeholder={searchInput.placeholder}
              onSubmitEditing={searchInput.onSubmitEditing}
              editable={!searchInput.onPress}
              style={{
                backgroundColor: theme.colors.surface,
                height: 48,
                marginHorizontal: theme.spacing.sm,
              }}
            />
          );

          if (!searchInput.onPress) {
            return <View>{searchBar}</View>;
          }

          return (
            <TouchableOpacity
              onPress={searchInput.onPress}
              activeOpacity={0.8}
            >
              <View pointerEvents="none">
                {searchBar}
              </View>
            </TouchableOpacity>
          );
        })()}
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    // Flex row handled by Row
  },
  searchContainer: {
    // Padding handled inline for now
  },
});

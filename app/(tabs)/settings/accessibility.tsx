import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Switch } from '@/design/components/switches';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';

export default function AccessibilitySettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [reduceMotion, setReduceMotion] = React.useState(false);
  const [highContrast, setHighContrast] = React.useState(false);
  const [largeText, setLargeText] = React.useState(false);

  return (
    <SettingsSubPage title={t('settings.accessibility')}>
      <View style={styles.container}>
        <View style={styles.section}>
          <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
            <Icon name="SlideTextIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
            <Stack style={{ flex: 1 }}>
              <AppText variant="body">{t('settings.reduceMotion')}</AppText>
              <AppText variant="caption" color={theme.colors.textSecondary}>{t('settings.reduceMotionDescription')}</AppText>
            </Stack>
            <Switch value={reduceMotion} onValueChange={setReduceMotion} />
          </Row>

          <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
            <Icon name="ContrastIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
            <Stack style={{ flex: 1 }}>
              <AppText variant="body">{t('settings.highContrast')}</AppText>
              <AppText variant="caption" color={theme.colors.textSecondary}>{t('settings.highContrastDescription')}</AppText>
            </Stack>
            <Switch value={highContrast} onValueChange={setHighContrast} />
          </Row>

          <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
            <Icon name="TextFontSizeIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
            <Stack style={{ flex: 1 }}>
              <AppText variant="body">{t('settings.largeText')}</AppText>
              <AppText variant="caption" color={theme.colors.textSecondary}>{t('settings.largeTextDescription')}</AppText>
            </Stack>
            <Switch value={largeText} onValueChange={setLargeText} />
          </Row>
        </View>
      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
});
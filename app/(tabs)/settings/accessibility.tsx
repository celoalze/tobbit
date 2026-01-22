import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Switch } from '@/design/components/switches';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { RadioButtonGroup, RadioButtonItem } from '@/design/components/inputs/RadioButton';
import { useThemeContext } from '@/core/contexts/ThemeContext';
import { type FontScale } from '@/design/tokens/typography';

export default function AccessibilitySettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { fontScale, setFontScale } = useThemeContext();
  const [reduceMotion, setReduceMotion] = React.useState(false);
  const [highContrast, setHighContrast] = React.useState(false);

  const textSizeOptions: Array<{ label: string; value: FontScale }> = [
    { label: t('settings.textSizeSmaller'), value: '-1' },
    { label: t('settings.textSizeDefault'), value: '0' },
    { label: t('settings.textSizeLarger'), value: '1' },
  ];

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
          </Row>
          <RadioButtonGroup
            value={fontScale}
            onValueChange={(value) => setFontScale(value as FontScale)}
          >
            {textSizeOptions.map(option => (
              <RadioButtonItem
                key={option.value}
                label={option.label}
                value={option.value}
                style={{ paddingHorizontal: spacing.md }}
              />
            ))}
          </RadioButtonGroup>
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

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { RadioButtonGroup, RadioButtonItem } from '@/design/components';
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
        <List.Section bottomSpacing="xl">
          <List.Item
            title={t('settings.reduceMotion')}
            description={t('settings.reduceMotionDescription')}
            left={(props: any) => <Icon name="slide-text" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
            right={<List.Switch value={reduceMotion} onValueChange={setReduceMotion} />}
          />

          <List.Item
            title={t('settings.highContrast')}
            description={t('settings.highContrastDescription')}
            left={(props: any) => <Icon name="dark-theme" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
            right={<List.Switch value={highContrast} onValueChange={setHighContrast} />}
          />
        </List.Section>

        <List.Section bottomSpacing="xl">
          <List.Item
            title={t('settings.largeText')}
            description={t('settings.largeTextDescription')}
            left={(props: any) => <Icon name="text-font-size" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
          />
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
        </List.Section>
      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

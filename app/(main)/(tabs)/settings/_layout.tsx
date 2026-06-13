import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function SettingsLayout() {
  const { t } = useTranslation();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen 
        name="index" 
        options={{ 
          title: t('settings.title')
        }} 
      />
      <Stack.Screen 
        name="account" 
        options={{ 
          title: t('settings.account')
        }} 
      />
      <Stack.Screen 
        name="edit-profile" 
        options={{ 
          title: t('settings.editProfile')
        }} 
      />
      <Stack.Screen 
        name="change-password" 
        options={{ 
          title: t('settings.changePassword')
        }} 
      />
      <Stack.Screen 
        name="email" 
        options={{ 
          title: t('settings.emailSettings')
        }} 
      />
      <Stack.Screen 
        name="privacy" 
        options={{ 
          title: t('settings.privacy')
        }} 
      />
      <Stack.Screen 
        name="moderation" 
        options={{ 
          title: t('settings.moderation')
        }} 
      />
      <Stack.Screen 
        name="appearance" 
        options={{ 
          title: t('settings.appearance')
        }} 
      />
      <Stack.Screen 
        name="accessibility" 
        options={{ 
          title: t('settings.accessibility')
        }} 
      />
      <Stack.Screen 
        name="languages" 
        options={{ 
          title: t('settings.languages')
        }} 
      />
      <Stack.Screen 
        name="help" 
        options={{ 
          title: t('settings.help')
        }} 
      />
      <Stack.Screen 
        name="about" 
        options={{ 
          title: t('settings.about')
        }} 
      />
      <Stack.Screen 
        name="messages" 
        options={{ 
          title: t('navigation.messages') || 'Messages'
        }} 
      />
    </Stack>
  );
}

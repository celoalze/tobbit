import { Stack } from 'expo-router';

export default function MainStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="liked" />
      <Stack.Screen name="lists" />
      <Stack.Screen name="starter-pack" />
    </Stack>
  );
}

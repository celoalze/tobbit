import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs
      initialRouteName="inbox"
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
        unmountOnBlur: false,
        detachInactiveScreens: false,
        animationEnabled: false,
      } as any}
    />
  );
}

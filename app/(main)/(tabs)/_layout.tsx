import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs
      initialRouteName="inbox"
      lazy={false}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
        unmountOnBlur: false,
        detachInactiveScreens: false,
        animationEnabled: false,
      }}
    />
  );
}

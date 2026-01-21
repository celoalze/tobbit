import { Redirect } from "expo-router";

/**
 * Tabs index redirects to /feed to avoid duplicate feed pages
 */
export default function TabsIndexRedirect() {
  return <Redirect href="/(tabs)/feed" />;
}

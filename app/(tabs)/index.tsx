import { Redirect } from "expo-router";

/**
 * Tabs index redirects to /inbox to avoid duplicate inbox pages
 */
export default function TabsIndexRedirect() {
  return <Redirect href="/(tabs)/inbox" />;
}

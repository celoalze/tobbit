// Redirect root path to the main Inbox route to avoid "Unmatched Route" on "/".
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/(main)/(tabs)/inbox" />;
}

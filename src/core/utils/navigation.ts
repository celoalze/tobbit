import { Router } from "expo-router";

/**
 * Safely navigates back. If there is no previous entry in the history stack,
 * it will redirect the user to a fallback route (defaults to the main feed).
 *
 * @param router Expo Router instance returned by `useRouter()`.
 * @param fallback Route to fallback when there is no history entry.
 */
export function safeGoBack(router: any, fallback: string = "/(main)/(tabs)/inbox") {
  try {
    if (typeof router?.canGoBack === "function" && router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallback as any);
    }
  } catch {
    // As a last resort, ensure we land somewhere safe.
    router.replace(fallback as any);
  }
}

import { useEffect } from 'react';
import { APP_NAME, APP_ID, APP_SCHEME } from '@core/config';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';

export interface SeoHeadProps {
  title?: string;
  description?: string;
  image?: string;
  themeColor?: string;
  canonicalUrl?: string;
  ogType?: 'website' | 'article' | 'profile' | 'book';
  twitterCard?: 'summary' | 'summary_large_image' | 'app' | 'player';
  appLinks?: {
    ios?: {
      appStoreId?: string;
      appName?: string;
      url?: string;
    };
    android?: {
      package?: string;
      appName?: string;
      url?: string;
    };
  };
  children?: React.ReactNode;
}

const setMetaTag = (selector: string, attribute: string, value: string | undefined | null) => {
  if (typeof document === 'undefined') return;

  let element = document.querySelector(selector);
  if (value) {
    if (!element) {
      element = document.createElement('meta');
      // Parse selector to set attributes
      const nameMatch = selector.match(/name="([^"]+)"/);
      const propertyMatch = selector.match(/property="([^"]+)"/);

      if (nameMatch) element.setAttribute('name', nameMatch[1]);
      if (propertyMatch) element.setAttribute('property', propertyMatch[1]);

      document.head.appendChild(element);
    }
    element.setAttribute(attribute, value);
  } else if (element) {
    element.remove();
  }
};

const setLinkTag = (rel: string, href: string | undefined | null, additionalAttributes: Record<string, string> = {}) => {
  if (typeof document === 'undefined') return;

  let element = document.querySelector(`link[rel="${rel}"]`);
  if (href) {
    if (!element) {
      element = document.createElement('link');
      element.setAttribute('rel', rel);
      document.head.appendChild(element);
    }
    element.setAttribute('href', href);
    Object.entries(additionalAttributes).forEach(([key, value]) => {
      element?.setAttribute(key, value);
    });
  } else if (element) {
    element.remove();
  }
};

/**
 * Reusable SEO head component for web pages.
 * Renders dynamic <title>, meta description, Open Graph / Twitter tags, and theme-color.
 * Updates the document head directly on client-side navigation.
 * Supports localization by updating the HTML lang attribute.
 * Implements best practices from major social apps (canonical URLs, app links, etc).
 */
export function SeoHead({
  title = APP_NAME,
  description,
  image,
  themeColor,
  canonicalUrl,
  ogType = 'website',
  twitterCard = 'summary_large_image',
  children,
}: SeoHeadProps) {
  const theme = useTheme();
  const { i18n } = useTranslation();

  // Default to background color for theme-color if not explicitly provided
  const resolvedThemeColor = themeColor || theme.colors.background || '#FFFFFF';
  const resolvedTitle = title || APP_NAME;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = resolvedTitle;

      // HTML Lang Attribute
      document.documentElement.lang = i18n.language || 'en';

      // Standard Meta Tags
      setMetaTag('meta[name="description"]', 'content', description);
      setMetaTag('meta[name="referrer"]', 'content', 'origin-when-crossorigin');
      setMetaTag('meta[name="google"]', 'content', 'notranslate');

      // Open Graph
      setMetaTag('meta[property="og:site_name"]', 'content', APP_NAME);
      setMetaTag('meta[property="og:type"]', 'content', ogType);
      setMetaTag('meta[property="og:title"]', 'content', resolvedTitle);
      setMetaTag('meta[property="og:description"]', 'content', description);
      setMetaTag('meta[property="og:url"]', 'content', canonicalUrl || window.location.href);
      setMetaTag('meta[property="og:image"]', 'content', image);

      // Twitter Card
      setMetaTag('meta[name="twitter:card"]', 'content', twitterCard);
      setMetaTag('meta[name="twitter:title"]', 'content', resolvedTitle);
      setMetaTag('meta[name="twitter:description"]', 'content', description);
      setMetaTag('meta[name="twitter:image"]', 'content', image);

      // Theme Color
      setMetaTag('meta[name="theme-color"]', 'content', resolvedThemeColor);

      // Canonical URL
      setLinkTag('canonical', canonicalUrl);

      // App Links (Smart App Banner & Deep Linking)
      // These are static for the app but could be dynamic per page if needed
      // Currently using a hardcoded placeholder ID or environment variable if available
      const appStoreId = "111111111"; // Example: Threads ID, replace with real one when available
      const deepLinkUrl = `${APP_SCHEME}://${canonicalUrl ? new URL(canonicalUrl).pathname.replace(/^\//, '') : 'home'}`;

      // iOS App Link
      setMetaTag('meta[property="al:ios:app_name"]', 'content', APP_NAME);
      setMetaTag('meta[property="al:ios:app_store_id"]', 'content', appStoreId);
      setMetaTag('meta[property="al:ios:url"]', 'content', deepLinkUrl);

      // Android App Link
      setMetaTag('meta[property="al:android:app_name"]', 'content', APP_NAME);
      setMetaTag('meta[property="al:android:package"]', 'content', `com.${APP_ID}.app`);
      setMetaTag('meta[property="al:android:url"]', 'content', deepLinkUrl);

      // Apple Smart App Banner
      setMetaTag('meta[name="apple-itunes-app"]', 'content', `app-id=${appStoreId}, app-argument=${deepLinkUrl}`);
    }
  }, [resolvedTitle, description, image, resolvedThemeColor, i18n.language, canonicalUrl, ogType, twitterCard]);

  // Render children if any (rarely used but supported for custom tags)
  return (
    <>
      {children}
    </>
  );
}

export default SeoHead;

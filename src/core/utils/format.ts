import i18n from '@/languages';

/**
 * Returns the requested locale or falls back to the current user locale from i18n.
 */
function resolveLocale(locale?: string): string {
  return locale ?? i18n.language ?? 'en';
}

/**
 * Formats numbers using Intl.NumberFormat in a compact notation respecting user locale.
 *
 * Example results:
 *   - pt-BR: "1,3 mil"
 *   - en-US: "1.3K"
 */
export function formatNumber(
  value: number,
  locale?: string,
  options: Intl.NumberFormatOptions = {
    notation: 'compact',
    maximumFractionDigits: 1,
  },
): string {
  return new Intl.NumberFormat(resolveLocale(locale), options).format(value);
}

/**
 * Formats currency values according to user locale.
 * Defaults to USD when no currency provided.
 */
export function formatCurrency(
  value: number,
  currency: string = 'USD',
  locale?: string,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(resolveLocale(locale), {
    style: 'currency',
    currency,
    ...options,
  }).format(value);
}

/**
 * Formats dates according to user locale.
 * Provide a Date object, timestamp, or ISO string.
 */
export function formatDate(
  date: Date | number | string,
  locale?: string,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  },
): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(resolveLocale(locale), options).format(d);
}

/**
 * Formats date & time with sensible defaults (short date, short time).
 */
export function formatDateTime(
  date: Date | number | string,
  locale?: string,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(resolveLocale(locale), options).format(d);
}

export function formatRelativeTime(
  date: Date | number | string,
  locale?: string,
): string {
  const d = date instanceof Date ? date : new Date(date);
  const now = Date.now();
  const diffSeconds = Math.floor((now - d.getTime()) / 1000);

  const absSeconds = Math.abs(diffSeconds);
  const t = (count: number, unit: string) => {
    const abbr = i18n.t(`time.abbr.${unit}`, { lng: resolveLocale(locale) });
    return `${count}${abbr}`;
  };

  if (absSeconds < 60) return t(absSeconds, 'second');

  const diffMinutes = Math.floor(absSeconds / 60);
  if (diffMinutes < 60) return t(diffMinutes, 'minute');

  const diffHours = Math.floor(absSeconds / 3600);
  if (diffHours < 24) return t(diffHours, 'hour');

  const diffDays = Math.floor(absSeconds / 86400);
  if (diffDays < 30) return t(diffDays, 'day');

  const diffMonths = Math.floor(absSeconds / 2592000);
  if (diffMonths < 12) return t(diffMonths, 'month');

  const diffYears = Math.floor(absSeconds / 31536000);
  return t(diffYears, 'year');
}

export function isSameDay(d1: Date | number | string, d2: Date | number | string): boolean {
  const a = new Date(d1);
  const b = new Date(d2);
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

/**
 * Formats a date for the timeline marker.
 * If showDate is true, returns localized Date (Today, Yesterday, or Date).
 * Otherwise returns Time.
 */
export function formatTimelineMarker(
  date: Date | number | string,
  showDate: boolean,
  locale?: string
): string {
  const d = date instanceof Date ? date : new Date(date);
  const now = new Date();
  const l = resolveLocale(locale);

  if (showDate) {
    // Check Currently
    const isToday = d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (isToday) return i18n.t('time.today', { defaultValue: 'Today' });

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = d.getDate() === yesterday.getDate() && d.getMonth() === yesterday.getMonth() && d.getFullYear() === yesterday.getFullYear();
    if (isYesterday) return i18n.t('time.yesterday', { defaultValue: 'Yesterday' });

    return new Intl.DateTimeFormat(l, { month: 'short', day: 'numeric', year: 'numeric' }).format(d).toUpperCase();
  } else {
    return new Intl.DateTimeFormat(l, { hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
  }
}

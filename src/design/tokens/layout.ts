// Design Tokens: Layout
// Composite layout values for consistent UI spacing, borders, breakpoints,
// and responsive pane dimensions.

import { spacing } from './spacing';
import { radius } from './radius';
import { borderWidth } from './borders';

export { spacing };

export const borders = {
    sm: borderWidth.thin,
};

export const roundness = {
    sm: radius.sm,
    md: radius.md,
    lg: radius.lg,
};

/**
 * Responsive breakpoints (min-width thresholds).
 *
 * - mobile:  < 768  → stack navigation + bottom tabs
 * - tablet:  768–1023 → 2-column (compact section + page)
 * - desktop: 1024–1439 → 2-column (section + page)
 * - wide:    ≥ 1440 → 3-column (section + page + detail panel)
 */
export const breakpoints = {
    /** Below this → mobile layout */
    mobile: 768,
    /** Below this → tablet layout (compact section + page) */
    tablet: 1024,
    /** At or above this → 3-column layout with detail panel */
    wide: 1440,
} as const;

/**
 * Fixed widths for layout panes.
 * Used by Pane, SectionPane, DetailPane, and ResponsiveLayout.
 */
export const paneWidths = {
    /** Slim sidebar navbar */
    navbar: 68,
    /** Expanded sidebar navbar (future) */
    navbarExpanded: 240,
    /** Section pane (Column 1) — desktop */
    section: 500,
    /** Section pane (Column 1) — compact for tablet */
    sectionCompact: 320,
    /** Detail/info panel (Column 3) — contextual right pane */
    detail: 380,
    /** Max readable width for main content area */
    pageMaxWidth: 800,
} as const;

export const layout = {
    spacing,
    borders,
    roundness,
    breakpoints,
    paneWidths,
    screenPadding: spacing.xs,
} as const;

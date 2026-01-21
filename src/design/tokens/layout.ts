// Design Tokens: Layout
// Composite layout values for consistent UI spacing and borders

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

export const layout = {
    spacing,
    borders,
    roundness,
    screenPadding: spacing.xs,
} as const;

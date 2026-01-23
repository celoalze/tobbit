// Design Tokens: Typography
// Pure token definitions - NO React or React Native imports allowed

export const fontSize = {
    xxxs: 10,
    xxs: 11,
    xs: 12,
    xsPlus: 13,
    sm: 14,
    smPlus: 15,
    md: 16,
    mdPlus: 18,
    lg: 20,
    xl: 24,
    xxl: 32,
    xxxl: 64,
} as const;

export type FontScale = '-1' | '0' | '1';

const fontScaleFactor = 0.0625;
const fontScaleMultipliers: Record<FontScale, number> = {
    '-1': 1 - fontScaleFactor,
    '0': 1,
    '1': 1 + fontScaleFactor,
};

export const computeFontScaleMultiplier = (scale: FontScale) => {
    return fontScaleMultipliers[scale] ?? 1;
};

export const isFontScale = (value: string | null | undefined): value is FontScale => {
    return value === '-1' || value === '0' || value === '1';
};

export const fontWeight = {
    regular: '400',
    medium: '500',
    semiBold: '600',
    bold: '700',
} as const;

export const lineHeight = {
    tight: 1.2,
    normal: 1.4,
    relaxed: 1.6,
} as const;

// Pre-composed typography variants
export const typography = {
    h1: {
        fontSize: fontSize.xxl,
        fontWeight: fontWeight.bold,
        lineHeight: fontSize.xxl * lineHeight.tight,
    },
    h2: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        lineHeight: fontSize.xl * lineHeight.tight,
    },
    h3: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.semiBold,
        lineHeight: fontSize.lg * lineHeight.tight,
    },
    h4: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semiBold,
        lineHeight: fontSize.md * lineHeight.tight,
    },
    title: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semiBold,
        lineHeight: fontSize.md * lineHeight.normal,
    },
    subtitle: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        lineHeight: fontSize.sm * lineHeight.normal,
    },
    body: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.regular,
        lineHeight: fontSize.md * lineHeight.normal,
    },
    bodyMuted: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.regular,
        lineHeight: fontSize.md * lineHeight.normal,
    },
    caption: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.regular,
        lineHeight: fontSize.sm * lineHeight.normal,
    },
    captionMuted: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.regular,
        lineHeight: fontSize.sm * lineHeight.normal,
    },
} as const;

export type TypographyVariant = keyof typeof typography;
export type FontSizeKey = keyof typeof fontSize;
export type FontWeightKey = keyof typeof fontWeight;

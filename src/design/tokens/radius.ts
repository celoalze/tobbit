// Design Tokens: Radius (Border Radius)
// Pure token definitions - NO React or React Native imports allowed

export const radius = {
    none: 0,
    sm: 4,
    md: 8,
    lg: 16,
    xl: 24,
    full: 9999, // For pill/capsule shapes
} as const;

export type RadiusKey = keyof typeof radius;
export type RadiusValue = (typeof radius)[RadiusKey];

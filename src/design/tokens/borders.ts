// Design Tokens: Borders
// Pure token definitions - NO React or React Native imports allowed

export const borderWidth = {
    none: 0,
    thin: 1,
    medium: 2,
} as const;

export type BorderWidthKey = keyof typeof borderWidth;

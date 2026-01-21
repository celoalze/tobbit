import { createContext } from 'react';
import { AppTheme } from './types';

export type ThemeContextValue = AppTheme;

export const ThemeContext = createContext<ThemeContextValue | null>(null);

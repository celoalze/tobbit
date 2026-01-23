import React from 'react';
import { AppText, type AppTextProps } from './AppText';

export type TextProps = AppTextProps;

export const Text = (props: AppTextProps) => {
    return <AppText {...props} />;
};


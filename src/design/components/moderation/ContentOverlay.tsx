import React from 'react';
import { View } from 'react-native';

interface ContentOverlayProps {
    decision?: any;
    children: React.ReactNode;
    [key: string]: any;
}

export const ContentOverlay = ({ children }: ContentOverlayProps) => {
    return <>{children}</>;
};

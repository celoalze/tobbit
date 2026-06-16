import React from 'react';
import { View } from 'react-native';
import { Avatar } from '@/design/components';
import { useTheme } from '@/design/theme';

interface GroupAvatarStackProps {
    avatars: (string | null | undefined)[];
    size?: number;
}

type Layout = {
    size: number;
    x: number;
    y: number;
    zIndex?: number;
    border?: boolean;
};

function getLayouts(count: number): Layout[] {
    if (count === 3) {
        return [
            { size: 68, x: -2, y: -2 },
            { size: 56, x: 38, y: 62 },
            { size: 46, x: 71, y: 18 },
        ];
    }
    if (count >= 4) {
        return [
            { size: 68, x: -2, y: -2 },
            { size: 56, x: 60, y: 49 },
            { size: 42, x: 14, y: 74 },
            { size: 32, x: 72, y: 9 },
        ];
    }
    // 2 members (default)
    return [
        { size: 76, x: -2, y: -2, zIndex: 20, border: true },
        { size: 76, x: 42, y: 42, zIndex: 10, border: true },
    ];
}

export function GroupAvatarStack({ avatars, size = 48 }: GroupAvatarStackProps) {
    const theme = useTheme();

    // Filter out invalid/empty avatars
    const validAvatars = avatars.filter(Boolean) as string[];

    if (validAvatars.length === 0) {
        return <Avatar fallbackIcon="account-multiple" size={size} />;
    }

    if (validAvatars.length === 1) {
        return <Avatar uri={validAvatars[0]} size={size} />;
    }

    const scale = size / 120;
    const marginOffset = size < 120 ? -2 : 0;
    const layouts = getLayouts(validAvatars.length);

    // Use the same transform-scale approach as Bluesky's AvatarBubbles:
    // All positions are in the 120px coordinate space. We apply transform: scale
    // from top-left origin to fit the target size container.
    return (
        <View style={{ width: size, height: size, padding: 2 }}>
            <View
                style={{
                    marginTop: marginOffset,
                    marginLeft: marginOffset,
                    transform: [{ scale }],
                    // transformOrigin 'top left' is supported on Web, ignored on native
                    // @ts-ignore
                    transformOrigin: 'top left',
                    width: 120,
                    height: 120,
                    position: 'relative',
                }}
            >
                {layouts.map((layout, i) => {
                    const avatarUri = validAvatars[i];
                    // If no avatar for this slot, show placeholder
                    return (
                        <View
                            key={i}
                            style={{
                                position: 'absolute',
                                left: layout.x,
                                top: layout.y,
                                zIndex: layout.zIndex ?? 10,
                                width: layout.size,
                                height: layout.size,
                                borderRadius: layout.size / 2,
                                borderWidth: layout.border ? 2 : 0,
                                borderColor: layout.border ? theme.colors.background : 'transparent',
                                overflow: 'hidden',
                            }}
                        >
                            <Avatar
                                uri={avatarUri ?? undefined}
                                fallbackIcon="account"
                                size={layout.size}
                            />
                        </View>
                    );
                })}
            </View>
        </View>
    );
}

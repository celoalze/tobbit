import React, { useMemo } from 'react';
import { Text, TextStyle, Linking } from 'react-native';
import { RichText as AtProtoRichText, AppBskyRichtextFacet } from '@atproto/api';
import { useTheme } from '@/design/theme';
import { useRouter } from 'expo-router';
import { AppText } from '@/design/components/typography/AppText';
import { getProfilePath } from '@/core/config';

interface RichTextRendererProps {
    text: string;
    facets?: AppBskyRichtextFacet.Main[];
    style?: TextStyle;
    numberOfLines?: number;
    extraText?: React.ReactNode;
    /** Cor dos links/menções/tags. Default: theme.colors.primary */
    linkColor?: string;
}

export const RichTextRenderer = ({ text, facets, style, numberOfLines, extraText, linkColor }: RichTextRendererProps) => {
    const theme = useTheme();
    const router = useRouter();
    const linkStyle = { color: linkColor ?? theme.colors.primary };

    const segments = useMemo(() => {
        const rt = new AtProtoRichText({ text, facets });
        return Array.from(rt.segments());
    }, [text, facets]);

    return (
        <AppText style={style} numberOfLines={numberOfLines}>
            {segments.map((segment, index) => {
                const { text } = segment;
                if (segment.isLink()) {
                    return (
                        <Text
                            key={index}
                            style={linkStyle}
                            allowFontScaling={false}
                            onPress={() => {
                                if (segment.link?.uri) {
                                    Linking.openURL(segment.link.uri);
                                }
                            }}
                        >
                            {text}
                        </Text>
                    );
                } else if (segment.isMention()) {
                    return (
                        <Text
                            key={index}
                            style={linkStyle}
                            allowFontScaling={false}
                            onPress={() => {
                                if (segment.mention?.did) {
                                    // ideally we have the handle, but DID is what we have in the facet.
                                    // We might need to resolve it or link to profile by DID if supported.
                                    // For now, assuming navigation by handle is preferred but we only get DID here usually.
                                    // Actually, let navigation handle DID if possible, or we just rely on the router supporting /profile/[id]
                                    router.push(getProfilePath(segment.mention.did) as any);
                                }
                            }}
                        >
                            {text}
                        </Text>
                    );
                } else if (segment.isTag()) {
                    return (
                        <Text
                            key={index}
                            style={linkStyle}
                            allowFontScaling={false}
                            onPress={() => {
                                if (segment.tag?.tag) {
                                    router.push({
                                        pathname: '/(main)/(tabs)/search',
                                        params: { q: `#${segment.tag.tag}` }
                                    });
                                }
                            }}
                        >
                            {text}
                        </Text>
                    );
                }
                return (
                    <Text key={index} allowFontScaling={false}>
                        {text}
                    </Text>
                );
            })}
            {extraText}
        </AppText>
    );
};

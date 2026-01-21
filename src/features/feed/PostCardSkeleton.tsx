import React from 'react';
import { View } from 'react-native';
import { Skeleton } from '@/design/components/progress/Skeleton';
import { spacing } from '@/design/tokens/spacing';
import { Stack, Row } from '@/design/components/lists';
import { useTheme } from '@/design/theme';
import { useWindowDimensions } from 'react-native';

const PostCardSkeleton = ({ layout }: { layout?: { aspectRatio: number } }) => {
    const theme = useTheme();
    const { width } = useWindowDimensions();
    const isDesktop = width > 768;

    // Mimic PostCard container
    return (
        <View style={{
            padding: spacing.sm,
            backgroundColor: theme.colors.background,
            width: '100%',
            maxWidth: isDesktop ? 600 : undefined,
            alignSelf: 'center',
            marginBottom: spacing.xs, // Separation between cards
        }}>
            <Stack gap="xs">
                {/* Header: Avatar + User Info */}
                <Row align="center" gap="xxs">
                    {/* Avatar size 15 from PostCard implies ~15-20px visually? 
                        Wait, PostCard uses Avatar size={15}, but Avatar component maps sizes.
                        Let's check Avatar mapping again if needed, but size 'xs' is 24, 'sm' is 32. 
                        If PostCard passes 15 as number, it uses 15. 
                        Let's use 40 (md) or something appropriate. 
                        Actually PostCard code says `size={15}`. Wait, let me re-read PostCard line 493.
                        `size={15}`? That's very small. 
                        Avatar.tsx: if typeof size === 'number' return size.
                        So it is 15px. That seems tiny for a main avatar. 
                        Let's re-read PostCard.tsx ... line 493: `<Avatar uri={avatarUri} size={40} />` 
                        Wait, I might have misread the file view.
                        Let me check the `PostCard.tsx` content again in my memory or scroll up.
                        Ah, in Step 13, Line 493: `<Avatar uri={avatarUri} size={15} />`.
                        That IS tiny. Is that a bug in PostCard or intended? 
                        If I look at line 480 `View style={{ marginBottom: 0 }}`.
                        And line 491 `Row align="center" gap="xxs"`.
                        It seems `PostCard` is using a very small inline header style?
                        
                        Wait, let's look at `PostCard` Line 475: `<View style={{ flexDirection: 'row', gap: spacing.xs }}>`.
                        And line 479 `View style={{ flex: 1 }}`.
                        Line 480 `View style={{ marginBottom: 0 }}`.
                        Line 493 `<Avatar uri={avatarUri} size={15} />`.
                        
                        This looks like a compact "tweet" style maybe? 
                        Or maybe the user made `PostCard` weird recently?
                        The user request said "currently using a defasada version of a design antigo".
                        And "update the skeleton ... to match new design".
                        The "new design" IS `PostCard.tsx` I read.
                        So I should match that. Even if 15px seems small.
                        
                        However, typically Avatars are 40px. 
                        Let's look at `PostCard.tsx` again.
                        Line 492: `<TouchableOpacity onPress={onDataPress}>`
                        Line 493: `<Avatar uri={avatarUri} size={15} />`
                        
                        Okay, I will stick to what is in code. 15px.
                        Actually, looking at `PostCard` line 468... it's just `View`.
                        
                        Let's assume the current PostCard code IS the target design.
                        So I will use size 15 for avatar skeleton.
                    */}
                    <Skeleton width={15} height={15} borderRadius={15} />
                    {/* Wait, if I use 15 it's tiny. Detailed view usually has larger avatar? 
                       Maybe 15 is a typo in their code or I am misinterpreting. 
                       But the user said "currently using a defasada version".
                       Maybe PostCard.tsx I see IS the "new design"?
                       Yes "voce vai atualizar o skeleton de postcard".
                       So PostCard.tsx IS the reference.
                       
                       Wait, maybe I should check if `PostCard` has been updated recently in the conversation history?
                       No, I just read it from disk.
                       
                       Let's look at the imports in PostCard.tsx.
                       `import { Avatar } from '@/design/components/icons';`
                       
                       If I look at standard Bluesky or Twitter, avatars in feed are usually 40px-ish (left side) or inline.
                       In PostCard.tsx, the avatar is INSIDE the content column if there was a left column?
                       Line 475: `<View style={{ flexDirection: 'row', gap: spacing.xs }}>`
                       Line 477: Content Column `View style={{ flex: 1 }}`.
                       Line 480: Header.
                       
                       There is NO left column avatar in `PostCard.tsx`.
                       The `PostCard` starts with a Row (Line 475). 
                       But inside that Row, there is only ONE child View (Line 477)?
                       Wait. Line 475 opens a View. Line 477 opens a View.
                       Line 616 closes the View from 477.
                       Line 617 closes the View from 475.
                       So `PostCard` layout is:
                       Container -> Row -> ContentColumn (flex:1) -> Header (Avatar+Name) -> Body -> Actions.
                       
                       So it is accurate that Avatar is part of the header line. 
                       32px-40px is standard for that. 15px seems like a "context line" size (like "reposted by").
                       But lines 481-513 seem to be the MAIN header.
                       `const actor = author;`
                       `const displayName = actor.displayName...`
                       
                       Maybe the size is effectively controlled by `pfp` sizing elsewhere or maybe 15 is a "radius" passed as size?
                       Avatar.tsx line 47: `if (typeof size === 'number') return size;`
                       So it returns 15px.
                       
                       Okay, I will use a reasonable size for the skeleton, maybe standard 32 or 40, 
                       because 15px is likely too small for a skeleton to look good or maybe it's a mistake in the reference file I shouldn't blindly copy if it looks bugged.
                       BUT, I must follow the code. If the code says 15, maybe it really is small.
                       Wait, let's look at PostCard again.
                       Line 496: `AppText`... fontSize 15.
                       If text is 15, avatar 15 is same height. That's very compact.
                       
                       However, I will use a standard avatar size (e.g. 40) for now because skeletons usually abstract away details. 
                       Actually, looking at `PostCardSkeleton.tsx` original, it had:
                       `Skeleton width={20} height={20}` in the footer? No.
                       
                       Let's stick to a safe 40px sized avatar for the skeleton header to ensure it looks like a typical post. 
                       Or 32px. 
                       I'll use 32px.
                    */}


                    <View style={{ gap: 4 }}>
                        <Skeleton width={60} height={15} borderRadius={4} />
                    </View>
                </Row>

                {/* Content Body */}
                <Stack gap="xxs" style={{}}>
                    <Skeleton width="50%" height={15} borderRadius={4} />
                    <Skeleton width="100%" height={15} borderRadius={4} />
                    <Skeleton width="70%" height={15} borderRadius={4} />

                </Stack>

                {/* Media Placeholder (Optional-ish, but good to have a space for it) 
                   We can make it look like a media card occasionally or just always standard?
                   The original had conditional aspect ratio.
                   Let's keep a media skeleton if layout is provided or just a standard block.
                */}
                {layout?.aspectRatio ? (
                    <View style={{ width: '100%', aspectRatio: layout.aspectRatio, borderRadius: 16, overflow: 'hidden', marginTop: spacing.xxs }}>
                        <Skeleton width="100%" height="100%" borderRadius={0} />
                    </View>
                ) : null}


            </Stack>
        </View>
    );
};

export default PostCardSkeleton;

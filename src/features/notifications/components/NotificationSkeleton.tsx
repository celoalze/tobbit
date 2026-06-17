// app/components/notifications/NotificationSkeleton.tsx
import React from 'react';
import { useTheme } from '@/design/theme';
import { Skeleton } from '@/design/components/progress';
import { Stack } from '@/design/components/lists';
import { Row } from '@/design/components/lists';
import { spacing } from '@/design/tokens/spacing';

const NotificationSkeleton = () => {
  const theme = useTheme();

  return (
    <Stack style={{ padding: spacing.md, backgroundColor: theme.colors.background }}>
      {[...Array(5)].map((_, index) => (
        <Row key={index} align="center" style={{ marginBottom: 24 }}>
          <Skeleton width={40} height={40} borderRadius={20} style={{ marginRight: 12 }} />
          <Stack style={{ flex: 1 }}>
            <Skeleton width="70%" height={12} borderRadius={4} />
            <Skeleton width="40%" height={12} borderRadius={4} style={{ marginTop: 8 }} />
          </Stack>
        </Row>
      ))}
    </Stack>
  );
};

export default NotificationSkeleton;

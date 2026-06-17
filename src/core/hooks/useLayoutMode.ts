import { useWindowDimensions } from 'react-native';
import { breakpoints } from '@/design/tokens/layout';

export type LayoutMode = 'mobile' | 'tablet' | 'desktop' | 'wide';

export const useLayoutMode = (): LayoutMode => {
    const { width } = useWindowDimensions();

    if (width < breakpoints.mobile) {
        return 'mobile';
    } else if (width < breakpoints.tablet) {
        return 'tablet';
    } else if (width < breakpoints.wide) {
        return 'desktop';
    }
    return 'wide';
};

export default useLayoutMode;


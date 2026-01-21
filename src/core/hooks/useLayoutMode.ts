import { useWindowDimensions } from 'react-native';

type LayoutMode = 'mobile' | 'tablet' | 'desktop';

const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 1024;

export const useLayoutMode = (): LayoutMode => {
    const { width } = useWindowDimensions();

    if (width < MOBILE_BREAKPOINT) {
        return 'mobile';
    } else if (width < TABLET_BREAKPOINT) {
        return 'tablet';
    }
    return 'desktop';
};

export default useLayoutMode;

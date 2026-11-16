import { useReducedMotion } from 'react-native-reanimated';
import { useSettingStore } from '@/src/stores/useSettingStore';

/**
 * True when either the operating system or the in-app setting requests less
 * motion.
 *
 * The application owns this preference: it combines a business setting with a
 * platform query, so it cannot live inside a component library that has no
 * access to application settings.
 */
export function useReducedMotionPreference(): boolean {
    const systemReducedMotion = useReducedMotion();
    const disableAnimations = useSettingStore((state) => state.disableAnimations);
    return disableAnimations || systemReducedMotion;
}

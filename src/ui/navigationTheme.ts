import { Platform } from 'react-native';

/**
 * Font stack for React Navigation's own chrome.
 *
 * The navigator draws system UI — the header's back label, the gesture
 * affordance — so it needs a font description of its own rather than a
 * component library's typography tokens.
 */
export const navigationFonts = {
    regular: { fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }), fontWeight: '400' as const },
    medium: { fontFamily: Platform.select({ ios: 'System', default: 'sans-serif-medium' }), fontWeight: '500' as const },
    bold: { fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }), fontWeight: '700' as const },
    heavy: { fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }), fontWeight: '800' as const },
} as const;

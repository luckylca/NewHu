/**
 * Theme entry for the application layer.
 *
 * Business code reads the application's semantic theme from `useTheme`. The
 * hook name is kept from the pre-refactor API on purpose — it is now served by
 * the application adapter layer, not forwarded from a component library, so
 * pages cannot accidentally depend on one family's token tree.
 */
export { useAppUITheme as useTheme, useAppUITheme, useUIRuntime, useActiveAdapter, UIProvider } from '../ThemeProvider';
export type { BackdropKind } from '../ThemeProvider';
export { APP_THEME_NAMES, THEME_CHOICES, isAppThemeName, normalizeThemeName } from '../themeFamilies';
export { uiRegistry, resolveAdapter } from '../registry';
export {
    getWallpaperBase,
    getWallpaperBlurRadius,
    getWallpaperScrim,
    resolveBackdropSource,
    wallpaperConfig,
} from './wallpaper';
export type { BackdropSource, WallpaperBlurLevel } from './wallpaper';
export type {
    AppTheme,
    AppThemeColors,
    AppThemeMetrics,
    AppThemeName,
    AppThemeRadius,
    AppThemeSpacing,
    AppearanceMode,
} from '../types';

/**
 * Wallpaper presentation values owned by the application.
 *
 * Blur radii, scrims and the base colours behind a user wallpaper are
 * application presentation, not a component library's tokens: the wallpaper is
 * picked and persisted by this app. The values match what the app has always
 * rendered, so a wallpaper looks the same whichever library is mounted.
 */
export type WallpaperBlurLevel = 'off' | 'low' | 'medium' | 'high';

export const wallpaperConfig = {
    opacity: 0.75,
    base: { light: '#FAFAFC', dark: '#0A0A0C' },
    blurRadius: {
        off: 0,
        low: 10,
        medium: 25,
        high: 45,
    } satisfies Record<WallpaperBlurLevel, number>,
    scrim: {
        light: 'rgba(250,250,252,0.55)',
        dark: 'rgba(10,10,12,0.55)',
    },
} as const;

export function getWallpaperBlurRadius(level: WallpaperBlurLevel): number {
    return wallpaperConfig.blurRadius[level];
}

export function getWallpaperScrim(dark: boolean): string {
    return dark ? wallpaperConfig.scrim.dark : wallpaperConfig.scrim.light;
}

export function getWallpaperBase(dark: boolean): string {
    return dark ? wallpaperConfig.base.dark : wallpaperConfig.base.light;
}

/** Which scene the application paints behind page content. */
export type BackdropSource = 'userWallpaper' | 'ambient' | 'themeColor';

/**
 * User wallpaper always wins. Otherwise the mounted library decides whether it
 * supplies an ambient scene, which the runtime reports as `backdrop`.
 */
export function resolveBackdropSource(hasUserWallpaper: boolean, hasAmbientScene: boolean): BackdropSource {
    if (hasUserWallpaper) return 'userWallpaper';
    return hasAmbientScene ? 'ambient' : 'themeColor';
}

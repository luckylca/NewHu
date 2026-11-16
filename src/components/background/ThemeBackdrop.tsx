import { getWallpaperScrim, useTheme } from '@/src/ui/theme';
import { useUIRuntime } from '@/src/ui/ThemeProvider';
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { DefaultAmbientBackdrop } from './DefaultAmbientBackdrop';
import { WallpaperLayer } from './WallpaperLayer';

/** The single route-level owner for user wallpaper, Liquid Glass ambient, and theme color. */
export const ThemeBackdrop = memo(function ThemeBackdrop({ simpleBackground = false }: { simpleBackground?: boolean }) {
    const theme = useTheme();
    // The runtime already decided which scene applies; the backdrop only paints
    // it. Re-deriving it here from the wallpaper flag would drift from the
    // adapter's own notion of an ambient scene.
    const { backdrop } = useUIRuntime();
    const source = backdrop;

    if (simpleBackground) {
        return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.background }]} />;
    }

    if (source === 'userWallpaper') {
        return (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <WallpaperLayer />
                <View
                    style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: getWallpaperScrim(theme.dark) },
                    ]}
                />
            </View>
        );
    }

    if (source === 'ambient') return <DefaultAmbientBackdrop dark={theme.dark} />;

    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.background }]} />;
});

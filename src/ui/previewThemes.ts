import {
    liquidGlassDarkTheme,
    liquidGlassLightTheme,
} from '@luckylca/react-native-liquid-glass';
import type { GlassTokens } from '@luckylca/react-native-liquid-glass';
import { resolveHyperTheme } from 'react-native-hyper-ui';

import type { AppThemeName } from './types';

/**
 * Preview tokens for the theme picker.
 *
 * The picker is the one screen that must draw every family at once, so it needs
 * each family's own token tree — not the resolved application theme, which
 * describes only the family that is mounted. This module is the second place
 * (after `adapters/`) allowed to know both libraries, and it exposes a
 * normalised shape so the picker does not branch on which package it is holding.
 *
 * Nothing else in the application should import this: business pages read
 * `useTheme()`.
 */
export interface ThemePreview {
    name: AppThemeName;
    dark: boolean;
    /** Library palette; identical role names in both families. */
    colors: ReturnType<typeof resolveHyperTheme>['colors'] | typeof liquidGlassLightTheme.colors;
    spacing: ReturnType<typeof resolveHyperTheme>['spacing'];
    /** Opaque backdrop behind a preview thumbnail. */
    wallpaperBase: string;
    /** Opaque scrim over a user wallpaper. */
    wallpaperScrim: string;
    /** `ambient` means the family paints its own default scene. */
    defaultBackdrop: 'none' | 'ambient';
    /** Surface family the bar and cards use. */
    topBarMaterial: 'solid' | 'glass';
    cardMaterial: 'solid' | 'glass';
    /** Optical tokens; present only for a family that paints glass. */
    glass?: GlassTokens;
}

export function resolvePreviewTheme(name: AppThemeName, dark: boolean): ThemePreview {
    if (name === 'liquidGlass') {
        const theme = dark ? liquidGlassDarkTheme : liquidGlassLightTheme;
        return {
            name,
            dark,
            colors: theme.colors,
            spacing: theme.spacing,
            wallpaperBase: dark ? theme.wallpaper.base.dark : theme.wallpaper.base.light,
            wallpaperScrim: dark ? theme.wallpaper.scrim.dark : theme.wallpaper.scrim.light,
            defaultBackdrop: theme.wallpaper.defaultBackdrop,
            topBarMaterial: theme.presentation.topBar.material,
            cardMaterial: theme.presentation.content.cardMaterial,
            glass: theme.glass,
        };
    }
    const theme = resolveHyperTheme(dark);
    return {
        name,
        dark,
        colors: theme.colors,
        spacing: theme.spacing,
        // HyperOS has no optical backdrop, so a preview uses the opaque page
        // colour rather than inventing a scene it cannot paint.
        wallpaperBase: theme.colors.background,
        wallpaperScrim: theme.wallpaper.scrim.light,
        defaultBackdrop: 'none',
        topBarMaterial: 'solid',
        cardMaterial: 'solid',
        glass: undefined,
    };
}

/** Backwards-compatible alias used by the picker's older call sites. */
export const resolveBaseTheme = resolvePreviewTheme;

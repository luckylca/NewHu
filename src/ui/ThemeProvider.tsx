import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useSettingStore } from '@/src/stores/useSettingStore';
import { resolveAdapter, uiRegistry } from './registry';
import {
    hyperosAdapter,
    hyperosHasAmbientBackdrop,
    resolveTheme as resolveHyperosTheme,
} from './adapters/hyperos';
import {
    liquidGlassAdapter,
    liquidGlassHasAmbientBackdrop,
    resolveTheme as resolveLiquidGlassTheme,
} from './adapters/liquidGlass';
import type {
    AppComponentSet,
    AppUIAdapter,
    AppOpticalCapability,
    AppOpticalDiagnostics,
    AppTheme,
    AppThemeName,
    AppWidgetSet,
    AppearanceMode,
} from './types';

export interface UIRuntimeValue {
    /** Resolved application theme: family, appearance, semantic colours. */
    theme: AppTheme;
    /** Component set for the resolved family. Identity is stable. */
    components: AppComponentSet;
    /** Secondary widget set for the resolved family. Identity is stable. */
    widgets: AppWidgetSet;
    /** Optical materials; absent for a family that paints no glass. */
    optical?: AppOpticalCapability;
    /** Native renderer diagnostics; absent without an optical engine. */
    diagnostics?: AppOpticalDiagnostics;
    /** Overlay layer for a bar that floats above page content. */
    Overlay: AppUIAdapter['Overlay'];
    /** The resolved adapter, for the few layout questions only it can answer. */
    adapter: AppUIAdapter;
    /** Family name and appearance, before theme resolution. */
    themeName: AppThemeName;
    dark: boolean;
    /** Which backdrop the application paints: user wallpaper, ambient, or none. */
    backdrop: BackdropKind;
    /** True when any backdrop (wallpaper or ambient scene) is painted. */
    hasBackdrop: boolean;
}

export type BackdropKind = 'userWallpaper' | 'ambient' | 'none';

const UIRuntimeContext = createContext<UIRuntimeValue | null>(null);

/**
 * Resolve the application UI runtime from user settings.
 *
 * This is where the application decides, once, which library is mounted and
 * what its semantic theme is. Components never re-derive it.
 */
export function useUIRuntimeValue(): UIRuntimeValue {
    const systemScheme = useColorScheme();
    const themeName = useSettingStore((state) => state.themeName);
    const followSystemTheme = useSettingStore((state) => state.followSystemTheme);
    const isDarkMode = useSettingStore((state) => state.isDarkMode);
    const wallpaperUri = useSettingStore((state) => state.wallpaperUri);

    return useMemo(() => {
        const resolvedName: AppThemeName = themeName === 'liquidGlass' ? 'liquidGlass' : 'hyperos';
        const dark = followSystemTheme ? systemScheme === 'dark' : isDarkMode;
        const hasWallpaper = Boolean(wallpaperUri);
        const ambient = resolvedName === 'liquidGlass'
            ? liquidGlassHasAmbientBackdrop()
            : hyperosHasAmbientBackdrop();
        const backdrop: BackdropKind = hasWallpaper ? 'userWallpaper' : ambient ? 'ambient' : 'none';
        const hasBackdrop = backdrop !== 'none';
        const theme = resolvedName === 'liquidGlass'
            ? resolveLiquidGlassTheme(resolvedName, dark, hasBackdrop)
            : resolveHyperosTheme(resolvedName, dark, hasBackdrop);
        const adapter = resolvedName === 'liquidGlass' ? liquidGlassAdapter : hyperosAdapter;
        return {
            theme,
            components: adapter.components,
            widgets: adapter.widgets,
            optical: adapter.optical,
            diagnostics: adapter.diagnostics,
            Overlay: adapter.Overlay,
            adapter,
            themeName: resolvedName,
            dark,
            backdrop,
            hasBackdrop,
        };
    }, [themeName, followSystemTheme, systemScheme, isDarkMode, wallpaperUri]);
}

/**
 * Read the current application UI runtime.
 *
 * Throws outside the provider instead of silently returning a default theme:
 * a component reading a different theme than its siblings would render with
 * mixed appearance and is much harder to diagnose than a clear error.
 */
export function useUIRuntime(): UIRuntimeValue {
    const value = useContext(UIRuntimeContext);
    if (!value) throw new Error('useUIRuntime must be used inside <UIProvider>.');
    return value;
}

/** Semantic theme only — the common case for business pages. */
export function useAppUITheme(): AppTheme {
    return useUIRuntime().theme;
}

export function UIProvider({ value, children }: { value: UIRuntimeValue; children: React.ReactNode }) {
    return <UIRuntimeContext.Provider value={value}>{children}</UIRuntimeContext.Provider>;
}

/** Appearance-only helper for the few places that need it without a tree. */
export function useSystemAppearance(): AppearanceMode {
    return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** The adapter currently mounted; used by the root to pick the library Provider. */
export function useActiveAdapter() {
    const { themeName } = useUIRuntime();
    return uiRegistry[themeName];
}

export { resolveAdapter };

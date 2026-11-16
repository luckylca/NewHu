import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ThemeProvider, liquidGlassDarkTheme, liquidGlassLightTheme, useTheme } from '@/src/ui/theme';
import { MotionProvider } from '@/src/ui/motion';
import {
    GlassAppearanceProvider,
    GlassMaterialProvider,
    RouteGlassCaptureScope,
    RouteGlassCaptureSource,
} from '@newhu/react-native-liquid-glass';
import type { GlassQuality } from '@newhu/react-native-liquid-glass';
import { DesignSystemGallery } from './gallery';
import { REFERENCE_STAGE_COMPONENTS } from './reference-stages';
import {
    BACKGROUND_LABELS,
    StageToolbar,
    StageViewport,
    nextBackground,
    parseBackground,
    parseReferenceKey,
    ReferenceBackdrop,
    type PreviewBackground,
    type ReferenceKey,
} from './shared';

/**
 * Liquid Glass design-system preview.
 *
 * Two entry points share one rendering stack:
 *   /dev/design-system                     complete component gallery
 *   /dev/design-system?reference=<key>     single-component reference stage
 *
 * Query parameters used by capture automation:
 *   dark=0|1        force light/dark theme
 *   background=fixture|split|solid
 *   chrome=0        hide the control overlay for clean pixel captures
 *   y=<dp>          initial stage offset
 *   quality=high|balanced|fallback
 */
export default function DesignSystemPreviewRoute() {
    const params = useLocalSearchParams<{
        reference?: string | string[];
        dark?: string | string[];
        background?: string | string[];
        chrome?: string | string[];
        dialog?: string | string[];
        y?: string | string[];
        quality?: string | string[];
    }>();
    const appTheme = useTheme();
    const reference = parseReferenceKey(params.reference);
    const queryDark = Array.isArray(params.dark) ? params.dark[0] : params.dark;
    const queryQuality = Array.isArray(params.quality) ? params.quality[0] : params.quality;
    const queryY = Number(Array.isArray(params.y) ? params.y[0] : params.y);
    const queryChrome = Array.isArray(params.chrome) ? params.chrome[0] : params.chrome;
    const queryDialog = Array.isArray(params.dialog) ? params.dialog[0] : params.dialog;
    const showDialog = queryDialog === '1';
    const [dark, setDark] = useState(queryDark === '1' ? true : queryDark === '0' ? false : appTheme.dark);
    const [background, setBackground] = useState<PreviewBackground>(() => parseBackground(params.background));
    const [quality, setQuality] = useState<GlassQuality>(
        queryQuality === 'balanced' || queryQuality === 'fallback' ? queryQuality : 'high',
    );
    const [reducedMotion, setReducedMotion] = useState(false);
    const [offsetY, setOffsetY] = useState(Number.isFinite(queryY) ? queryY : 0);
    const showChrome = queryChrome !== '0';
    const previewTheme = dark ? liquidGlassDarkTheme : liquidGlassLightTheme;

    const openReference = useCallback((key: ReferenceKey) => {
        router.push({ pathname: '/dev/design-system', params: { reference: key } });
    }, []);
    const cycleBackground = useCallback(() => {
        setBackground((current) => nextBackground(current));
    }, []);

    const Stage = reference === 'gallery' ? null : REFERENCE_STAGE_COMPONENTS[reference] ?? null;
    // The pinned Dialog paints its dim scrim onto the wallpaper layer before the
    // card samples it. Sampling a translucent overlay would lose energy to
    // premultiplied-alpha decay, so the Dialog stage folds the scrim into its
    // colorControls instead (see DialogReferenceStage).
    // Control Center blurs the wallpaper layer itself (4dp) before the tiles
    // sample it, so the captured backdrop carries the same blur.
    const backdropBlur = reference === 'control-center' ? 4 : undefined;
    const backdropNode = <ReferenceBackdrop background={background} dark={dark} blurRadius={backdropBlur} />;

    // The pinned reference applies no app-level tint to its glass (only the
    // material's own surfaceColor), while the NewHu themes paint a light/dark
    // veil over every surface. A/B on the Control Center grid measured that
    // veil as a uniform +10/255 (light) on the sampled backdrop, so reference
    // routes render with a transparent tint.
    const referenceTokens = useMemo(
        () => ({ ...previewTheme.glass, quality, tint: { light: 'transparent', dark: 'transparent' } }),
        [previewTheme.glass, quality],
    );

    return (
        <ThemeProvider value={previewTheme}>
            <GlassAppearanceProvider
                tokens={referenceTokens}
                dark={dark}
                reducedMotion={reducedMotion}
            >
                <MotionProvider reduced={reducedMotion}>
                    <GlassMaterialProvider
                        tokens={referenceTokens}
                        dark={dark}
                        reducedMotion={reducedMotion}
                        backdrop={backdropNode}
                        themeBackdrop={backdropNode}
                        themeBackdropRevision={`design-system-preview-v3-${background}-${dark ? 'dark' : 'light'}-${reference}`}
                        inlineBackdropByDefault
                        defaultSamplingSource="themeBackdrop"
                        style={{ flex: 1, backgroundColor: 'transparent' }}
                    >
                        <View style={{ flex: 1 }}>
                            {Stage ? (
                                <RouteGlassCaptureScope>
                                    <RouteGlassCaptureSource>
                                        <StageViewport
                                            background={background}
                                            dark={dark}
                                            offsetY={offsetY}
                                            backgroundBlur={backdropBlur}
                                            toolbar={showChrome ? (
                                                <StageToolbar
                                                    title={`${reference} · ${BACKGROUND_LABELS[background]}`}
                                                    subtitle={`${dark ? 'dark' : 'light'} · ${quality}`}
                                                    onBack={() => router.replace('/dev/design-system')}
                                                    dark={dark}
                                                    onDarkChange={setDark}
                                                    background={background}
                                                    onCycleBackground={cycleBackground}
                                                    offsetY={offsetY}
                                                    onOffsetY={setOffsetY}
                                                />
                                            ) : undefined}
                                        >
                                            <Stage dark={dark} chrome={showChrome} />
                                        </StageViewport>
                                    </RouteGlassCaptureSource>
                                </RouteGlassCaptureScope>
                            ) : (
                                <RouteGlassCaptureScope>
                                    <RouteGlassCaptureSource>
                                        <DesignSystemGallery
                                            dark={dark}
                                            onDarkChange={setDark}
                                            background={background}
                                            onCycleBackground={cycleBackground}
                                            quality={quality}
                                            onQualityChange={setQuality}
                                            reducedMotion={reducedMotion}
                                            onReducedMotionChange={setReducedMotion}
                                            onOpenReference={openReference}
                                            initialDialogOpen={showDialog}
                                        />
                                    </RouteGlassCaptureSource>
                                </RouteGlassCaptureScope>
                            )}
                        </View>
                    </GlassMaterialProvider>
                </MotionProvider>
            </GlassAppearanceProvider>
        </ThemeProvider>
    );
}

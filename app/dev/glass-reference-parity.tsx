import { GlassAppearanceProvider, GlassSurface, RouteGlassCaptureScope, RouteGlassCaptureSource, setGlassNativeEngine, setSharedPassEnabled, setSharedPassProbe, useGlassPressMotion, useLiquidGlassTheme } from '@luckylca/react-native-liquid-glass';
import type { GlassReferenceHighlightStyle, GlassReferenceInteractionProfile, GlassTokens } from '@luckylca/react-native-liquid-glass';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/src/ui/theme';

// Pin the core engine at module scope: the engine is fixed when a provider mounts,
// so pinning it inside the component would arrive after the tree already exists and
// the fixture's surfaces would quietly fall back to the legacy path.
setGlassNativeEngine('core');

const FIXTURE_HEIGHT = 240;
const PRESETS = {
    small: { width: 112, height: 52, radius: 26 },
    long: { width: 360, height: 72, radius: 36 },
    circle: { width: 80, height: 80, radius: 40 },
    rect: { width: 180, height: 120, radius: 24 },
    dialog: { width: 340, height: 180, radius: 28 },
    capsule: { width: 252, height: 88, radius: 44 },
} as const;

type FixturePreset = keyof typeof PRESETS;

export default function GlassReferenceParityFixture() {
    const theme = useTheme();
    const glassTheme = useLiquidGlassTheme();
    const { preset, highlight, profile, progress, pass, second } = useLocalSearchParams<{
        preset?: string;
        highlight?: string;
        profile?: string;
        progress?: string;
        pass?: string;
        second?: string;
    }>();
    const { width: windowWidth } = useWindowDimensions();
    const presetName = (preset && preset in PRESETS ? preset : 'capsule') as FixturePreset;
    const highlightStyle: GlassReferenceHighlightStyle = highlight === 'ambient' || highlight === 'plain'
        ? highlight
        : 'default';
    const interactionProfile: GlassReferenceInteractionProfile | undefined = profile === 'toggle' || profile === 'slider' || profile === 'tab' || profile === 'button'
        ? profile
        : undefined;
    const shape = PRESETS[presetName];
    const width = Math.min(shape.width, Math.max(windowWidth - 16, 1));
    const interactionProgress = Math.max(0, Math.min(1, Number(progress) || 0));
    const [pressTargetActive, setPressTargetActive] = useState(false);
    const [pressCount, setPressCount] = useState(0);
    const pressMotion = useGlassPressMotion(width / 2, shape.height / 2);
    useEffect(() => {
        // One build, one scene, two paths: the toggle exists so the per-surface
        // renderer and the shared pass can be compared on identical pixels.
        if (pass === undefined) return;
        setSharedPassEnabled(pass !== '0');
        setSharedPassProbe(pass === '2');
    }, [pass]);

    useEffect(() => {
        pressMotion.progress.value = interactionProgress;
    }, [interactionProgress, pressMotion.progress]);
    const tokens = useMemo<GlassTokens>(() => ({
        ...glassTheme.glass,
        enabled: true,
        quality: 'high',
        interaction: { enabled: true },
        materials: {
            ...glassTheme.glass.materials,
            surface: {
                ...glassTheme.glass.materials.surface,
                opticsModel: 'referenceParity',
                referenceHighlightStyle: highlightStyle,
                referenceInteractionProfile: interactionProfile,
                radius: shape.radius,
                opacity: 1,
                blurRadius: 2,
                refractionHeight: 12,
                refractionAmount: -24,
                saturation: 1.5,
                chromaticAberration: 0,
                highlightAlpha: 0.5,
                highlightWidth: 0.5,
                highlightAngle: 45,
                highlightFalloff: 1,
                highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
                brightness: 0,
                contrast: 1,
                tintAlpha: 0,
                surfaceColor: { light: 'rgba(0,0,0,0)', dark: 'rgba(0,0,0,0)' },
                innerShadowStrength: 0,
                shadowOpacity: 0.1,
                shadowRadius: 24,
                shadowOffsetY: 4,
            },
        },
    }), [highlightStyle, interactionProfile, shape.radius, glassTheme.glass]);

    return (
        <GlassAppearanceProvider tokens={tokens} dark={theme.dark} reducedMotion={false}>
            <RouteGlassCaptureScope>
                <RouteGlassCaptureSource>
                    <View style={styles.root}>
                        <Text testID="glass-reference-fixture-state" style={styles.fixtureLabel}>
                            {presetName} / {highlightStyle}{interactionProfile ? ` / ${interactionProfile} ${interactionProgress.toFixed(2)}` : ''}{pressTargetActive ? ' / touch-down' : ''} / taps {pressCount}
                        </Text>
                        <ImageBackground
                            source={require('../../assets/images/liquid-glass-reference-fixture.png')}
                            resizeMode="stretch"
                            style={{ width: windowWidth, height: FIXTURE_HEIGHT, justifyContent: 'center', alignItems: 'center' }}
                            imageStyle={styles.fixtureImage}
                        >
                            <GlassSurface
                                variant="surface"
                                // Keep in-flow layout while using the route's
                                // sibling overlay consumer for source isolation.
                                positioning="inFlow"
                                sampling="backdrop"
                                samplingSource="routeScene"
                                opticalProgress={pressMotion.progress}
                                opticalProgressValue={interactionProfile ? interactionProgress : undefined}
                                opticalPointX={pressMotion.pointX}
                                opticalPointY={pressMotion.pointY}
                                opticalVelocityX={pressMotion.velocityX}
                                opticalVelocityY={pressMotion.velocityY}
                                interactive={false}
                                materialOverrides={tokens.materials.surface}
                                style={{ width, height: shape.height, borderRadius: shape.radius }}
                            >
                                <Pressable
                                    accessibilityLabel="Reference glass interaction fixture"
                                    onPress={() => setPressCount((count) => count + 1)}
                                    onPressIn={(event) => {
                                        pressMotion.onPressIn(event);
                                        setPressTargetActive(true);
                                    }}
                                    onTouchMove={pressMotion.onTouchMove}
                                    onPressOut={(event) => {
                                        pressMotion.onPressOut(event);
                                        setPressTargetActive(false);
                                    }}
                                    style={{ width: '100%', height: '100%' }}
                                />
                            </GlassSurface>
                            {/* Second surface is opt-in. The pinned WebGL references
                                were captured with a single shape, so leaving this on
                                makes every parity score meaningless - it did, until
                                the drift was spotted. */}
                            {second === '1' && <GlassSurface
                                variant="surface"
                                positioning="inFlow"
                                sampling="backdrop"
                                samplingSource="routeScene"
                                interactive={false}
                                // Deliberately a different material: the pass shares one blur
                                // radius across every shape it composites, so a second shape with
                                // a much larger radius shows exactly how much that costs.
                                materialOverrides={tokens.materials.menu}
                                style={{ width, height: shape.height, borderRadius: shape.radius, marginTop: 24 }}
                            >
                                <View style={{ width: '100%', height: '100%' }} />
                            </GlassSurface>}
                        </ImageBackground>
                    </View>
                </RouteGlassCaptureSource>
            </RouteGlassCaptureScope>
        </GlassAppearanceProvider>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#152033' },
    fixtureLabel: { position: 'absolute', top: 32, left: 16, zIndex: 2, color: '#FFFFFF', fontSize: 12 },
    fixtureImage: { width: '100%', height: '100%' },
});

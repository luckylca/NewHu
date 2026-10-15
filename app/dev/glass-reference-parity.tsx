import { GlassAppearanceProvider, GlassSurface, RouteGlassCaptureScope, RouteGlassCaptureSource } from '@newhu/react-native-liquid-glass';
import type { GlassTokens } from '@newhu/react-native-liquid-glass';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { ImageBackground, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/src/ui/theme';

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
    const { preset } = useLocalSearchParams<{ preset?: string }>();
    const { width: windowWidth } = useWindowDimensions();
    const presetName = (preset && preset in PRESETS ? preset : 'capsule') as FixturePreset;
    const shape = PRESETS[presetName];
    const width = Math.min(shape.width, Math.max(windowWidth - 16, 1));
    const tokens = useMemo<GlassTokens>(() => ({
        ...theme.glass,
        enabled: true,
        quality: 'high',
        interaction: { enabled: true },
        materials: {
            ...theme.glass.materials,
            surface: {
                ...theme.glass.materials.surface,
                opticsModel: 'referenceParity',
                referenceHighlightStyle: 'default',
                radius: shape.radius,
                opacity: 1,
                blurRadius: 2,
                refractionHeight: 12,
                refractionAmount: -24,
                saturation: 1.5,
                chromaticAberration: 1,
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
    }), [shape.radius, theme.glass]);

    return (
        <GlassAppearanceProvider tokens={tokens} dark={theme.dark} reducedMotion={false}>
            <RouteGlassCaptureScope>
                <RouteGlassCaptureSource>
                    <View style={styles.root}>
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
                                interactive
                                materialOverrides={tokens.materials.surface}
                                style={{ width, height: shape.height, borderRadius: shape.radius }}
                                placeholderChildren={<View style={{ width, height: shape.height }} />}
                            />
                        </ImageBackground>
                    </View>
                </RouteGlassCaptureSource>
            </RouteGlassCaptureScope>
        </GlassAppearanceProvider>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#152033' },
    fixtureImage: { width: '100%', height: '100%' },
});

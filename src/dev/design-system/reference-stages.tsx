import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import {
    Button,
    FlightIcon,
    GlassButton,
    ReferenceSlider,
    ReferenceTabBar,
    Switch,
} from '@/src/ui';
import { Text } from '@/src/ui/primitives';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/src/ui/theme';
import { GlassSurface } from '@newhu/react-native-liquid-glass';
import Svg, { Path } from 'react-native-svg';
import {
    Blur,
    Canvas,
    Image as SkiaImage,
    LinearGradient,
    Mask,
    Rect,
    useImage,
    vec,
} from '@shopify/react-native-skia';
import type { GlassMaterialTokens } from '@newhu/react-native-liquid-glass';
import { StageExtras, StageStateLabel } from './shared';

export interface ReferenceStageProps {
    dark: boolean;
    /** When false the stage renders only the parity block (clean captures). */
    chrome: boolean;
}

function StageCard({ children, tone = 'light', style, onLayout }: { children: React.ReactNode; tone?: 'light' | 'dark' | 'clear'; style?: object; onLayout?: (event: LayoutChangeEvent) => void }) {
    return (
        <View
            onLayout={onLayout}
            style={[
                {
                    borderRadius: 24,
                    padding: 16,
                    backgroundColor: tone === 'clear' ? 'rgba(255,255,255,0.10)' : tone === 'dark' ? '#121212' : '#FFFFFF',
                },
                style,
            ]}
        >
            {children}
        </View>
    );
}

function Row({ children, gap = 12 }: { children: React.ReactNode; gap?: number }) {
    return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap }}>{children}</View>;
}

function DialogReferenceAction({
    label,
    fill,
    color,
    onPress,
}: {
    label: string;
    fill: string;
    color: string;
    onPress: () => void;
}) {
    const scale = useSharedValue(1);
    const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
    const animateTo = (value: number) => {
        scale.value = withSpring(value, { damping: 18, stiffness: 420, mass: 0.5 });
    };
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            onPressIn={() => animateTo(0.96)}
            onPressOut={() => animateTo(1)}
            style={{ flex: 1 }}
        >
            <Animated.View style={[{
                height: 48,
                borderRadius: 24,
                backgroundColor: fill,
                alignItems: 'center',
                justifyContent: 'center',
            }, animatedStyle]}>
                <Text size={16} color={color} style={{ includeFontPadding: false }}>{label}</Text>
            </Animated.View>
        </Pressable>
    );
}

/* ------------------------------------------------------------------ *
 * Button — mirrors the pinned catalog's four 48dp capsule materials.
 * ------------------------------------------------------------------ */
export function ButtonReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [taps, setTaps] = useState(0);
    return (
        <View style={{ alignItems: 'center' }}>
            {/* Parity block: exactly the four 48dp capsules and 16dp gaps
                from the pinned ButtonsContent.kt, centered by the stage. */}
            <View style={{ alignItems: 'center', gap: 16 }}>
                <GlassButton appearance="transparent" samplingSource="routeScene" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Transparent Liquid Button
                </GlassButton>
                <GlassButton appearance="surface" samplingSource="routeScene" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Surface Liquid Button
                </GlassButton>
                <GlassButton appearance="tinted" samplingSource="routeScene" tintColor="#0088FF" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Tinted Liquid Button
                </GlassButton>
                <GlassButton appearance="tinted" samplingSource="routeScene" tintColor="#FF8D28" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Tinted Liquid Button
                </GlassButton>
            </View>
            {chrome ? (
                <StageExtras>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <GlassButton appearance="surface" samplingSource="routeScene" size="small">S</GlassButton>
                        <GlassButton appearance="surface" samplingSource="routeScene" size="medium">M</GlassButton>
                        <GlassButton appearance="surface" samplingSource="routeScene" size="large">L</GlassButton>
                        <GlassButton appearance="surface" samplingSource="routeScene" size="medium" disabled>Disabled</GlassButton>
                    </View>
                    <StageStateLabel value={`button · idle · taps ${taps} · ${dark ? 'dark' : 'light'}`} />
                </StageExtras>
            ) : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Toggle — wallpaper + solid card, matching ToggleContent.kt.
 * ------------------------------------------------------------------ */
export function ToggleReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [on, setOn] = useState(false);
    return (
        <View style={{ alignItems: 'center' }}>
            <View style={{ alignItems: 'center', gap: 16 }}>
                <Switch value={on} onValueChange={setOn} />
                <View style={{ padding: 24 }}>
                    <View style={{ padding: 24, borderRadius: 32, backgroundColor: dark ? '#121212' : '#FFFFFF' }}>
                        <View style={{ paddingHorizontal: 32 }}>
                            <Switch value={on} onValueChange={setOn} referenceBackdropColor={dark ? '#121212' : '#FFFFFF'} />
                        </View>
                    </View>
                </View>
            </View>
            {chrome ? (
                <StageExtras>
                    <Row gap={10}>
                        <Button onPress={() => setOn(false)}>关闭</Button>
                        <Button onPress={() => setOn(true)}>开启</Button>
                    </Row>
                    <StageStateLabel value={`toggle · ${on ? 'on' : 'off'} · press and drag the knob`} />
                </StageExtras>
            ) : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Slider — independent track and glass thumb, live drag.
 * ------------------------------------------------------------------ */
export function SliderReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [value, setValue] = useState(0.5);
    const [complete, setComplete] = useState(0.5);
    const cardBg = dark ? '#121212' : '#FFFFFF';
    return (
        <View style={{ width: '100%', alignItems: 'center' }}>
            {/* Parity block: slider on the wallpaper, 16dp gap, then a 32dp
                radius card holding a second slider — the pinned SliderContent
                layout (160dp tall) centered on the stage. */}
            <View style={{ width: '100%' }}>
                <View style={{ paddingHorizontal: 32 }}>
                    <ReferenceSlider
                        fraction={value}
                        onValueChange={setValue}
                        onSlidingComplete={setComplete}
                        accessibilityLabel="Liquid Glass slider"
                    />
                </View>
                <View style={{ height: 16 }} />
                <View style={{ padding: 24 }}>
                    {/* The reference card centers the inner slider track in its
                        24dp box (track 9dp below the inner padding), so the
                        card's padding is asymmetric: 33 top / 15 bottom. */}
                    <View style={{ paddingLeft: 56, paddingRight: 56, paddingTop: 33, paddingBottom: 15, borderRadius: 32, backgroundColor: cardBg }}>
                        <ReferenceSlider
                            fraction={value}
                            onValueChange={setValue}
                            onSlidingComplete={setComplete}
                            accessibilityLabel="Liquid Glass slider in card"
                        />
                    </View>
                </View>
            </View>
            {chrome ? (
                <StageExtras>
                    <Row gap={10}>
                        {[0, 0.5, 1].map((target) => (
                            <Button key={target} onPress={() => { setValue(target); setComplete(target); }}>{`${Math.round(target * 100)}%`}</Button>
                        ))}
                    </Row>
                    <StageStateLabel value={`slider · ${Math.round(value * 100)}% · committed ${Math.round(complete * 100)}% · ${dark ? 'dark' : 'light'}`} />
                </StageExtras>
            ) : null}
        </View>
    );
}

export function BottomTabsReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [three, setThree] = useState(0);
    const [four, setFour] = useState(0);
    // Parity sweep hook: ?ih=10&ia=-14&bl=0&sa=1&hi=0.5&sc=clear
    const sweep = useLocalSearchParams<Record<string, string>>();
    const num = (key: string, fallback: number) => {
        const raw = sweep[key];
        const value = Number(Array.isArray(raw) ? raw[0] : raw);
        return Number.isFinite(value) && raw != null ? value : fallback;
    };
    const hasSweep = ['ih', 'ia', 'bl', 'sa', 'hi', 'sc'].some((key) => sweep[key] != null);
    const indicatorOptics = hasSweep ? {
        refractionHeight: num('ih', 10),
        refractionAmount: num('ia', -14),
        blurRadius: num('bl', 0),
        saturation: num('sa', 1),
        highlightAlpha: num('hi', 0.5),
        surfaceColor: (sweep.sc === 'clear' || sweep.sc == null)
            ? { light: 'transparent', dark: 'transparent' }
            : { light: 'rgba(255,255,255,0.6)', dark: 'rgba(255,255,255,0.12)' },
    } : undefined;
    return (
        <View style={{ width: '100%', alignItems: 'center' }}>
            {/* Parity block: two 64dp capsules (3 tabs + 4 tabs) with 32dp
                Column spacing and 36dp page padding, centered — the pinned
                BottomTabsContent layout. */}
            <View style={{ width: '100%', paddingHorizontal: 36, gap: 32 }}>
                <ReferenceTabBar
                    items={[{ label: 'Tab 1' }, { label: 'Tab 2' }, { label: 'Tab 3' }]}
                    selected={three}
                    onSelect={setThree}
                    indicatorOptics={indicatorOptics}
                    accessibilityLabel="Liquid Glass 3-tab bar"
                />
                <ReferenceTabBar
                    items={[{ label: 'Tab 1' }, { label: 'Tab 2' }, { label: 'Tab 3' }, { label: 'Tab 4' }]}
                    selected={four}
                    onSelect={setFour}
                    accessibilityLabel="Liquid Glass 4-tab bar"
                />
            </View>
            {chrome ? <StageStateLabel value={`bottom-tabs · 3-tab ${three} · 4-tab ${four} · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}


/* ------------------------------------------------------------------ *
 * Dialog — pinned catalog DialogContent.kt composition:
 * full-screen dim scrim + a 276dp card (radius 48, lens 24/-48, blur 16,
 * saturation 1.5, brightness 0.2, Plain highlight) with title, body and two
 * 48dp capsule buttons.
 * ------------------------------------------------------------------ */
const LOREM_IPSUM =
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.';

export const DIALOG_CARD_HEIGHT = 276;
export const DIALOG_CARD_PADDING = 40;

export function DialogReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const { height: windowHeight } = useWindowDimensions();
    const [cancelTaps, setCancelTaps] = useState(0);
    const [confirmTaps, setConfirmTaps] = useState(0);
    const contentColor = dark ? '#FFFFFF' : '#000000';
    const bodyColor = dark ? 'rgba(255,255,255,0.78)' : 'rgba(0,0,0,0.68)';
    const scrim = dark ? 'rgba(18,18,18,0.56)' : 'rgba(41,41,58,0.23)';
    const containerColor = dark ? 'rgba(18,18,18,0.4)' : 'rgba(250,250,250,0.6)';
    const accent = dark ? '#0091FF' : '#0088FF';
    const cancelFill = dark ? 'rgba(18,18,18,0.2)' : 'rgba(250,250,250,0.2)';
    // The reference bakes its dim scrim into the wallpaper the card samples
    // (wallpaper*a + scrim*(1-a)). A translucent overlay would lose energy to
    // premultiplied-alpha decay, so the same linear map is folded into the
    // card's colorControls: contrast = a, brightness = d + referenceBrightness
    // - 0.5 + 0.5*a (see ReferenceParityGlassShader.applyColorControls).
    const scrimAlpha = dark ? 0.56 : 0.23;
    const scrimRgb = dark ? 18 : 41;
    const scrimScale = 1 - scrimAlpha;
    const scrimOffset = (scrimAlpha * scrimRgb) / 255;
    const cardBrightness = (dark ? 0 : 0.2) + scrimOffset - 0.5 + 0.5 * scrimScale;
    return (
        <View style={{ width: '100%', height: windowHeight }}>
            {/* Reference scrim: dimColor = #29293A@0.23 (light) / #121212@0.56 (dark). */}
            <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: scrim }]}
            />
            <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: DIALOG_CARD_PADDING }}>
                <View style={{ height: DIALOG_CARD_HEIGHT }}>
                    <GlassSurface
                        variant="dialog"
                        positioning="inFlow"
                        sampling="backdrop"
                        interactive={false}
                        pointerEvents="none"
                        materialOverrides={{
                            opticsModel: 'referenceParity',
                            referenceHighlightStyle: 'plain',
                            referenceDepthEffect: true,
                            radius: 48,
                            blurRadius: dark ? 8 : 16,
                            refractionHeight: 24,
                            refractionAmount: -48,
                            saturation: 1.5,
                            contrast: scrimScale,
                            brightness: cardBrightness,
                            chromaticAberration: 0,
                            highlightAlpha: 0.38,
                            highlightWidth: 0.5,
                            highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
                            innerShadowStrength: 0,
                            shadowOpacity: 0.1,
                            shadowRadius: 24,
                            shadowOffsetY: 4,
                            surfaceColor: { light: containerColor, dark: containerColor },
                        }}
                        style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            right: 0,
                            height: DIALOG_CARD_HEIGHT,
                            borderRadius: 48,
                        }}
                    />
                    <View pointerEvents="none" style={{ position: 'absolute', left: 28, right: 28, top: 23, height: 36, justifyContent: 'center' }}>
                        <Text size={24} weight="medium" color={contentColor} style={{ includeFontPadding: false, fontFamily: 'Roboto', letterSpacing: -0.55 }}>
                            Dialog Title
                        </Text>
                    </View>
                    <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, top: 79, height: 100 }}>
                        <Text
                            size={15}
                            color={bodyColor}
                            numberOfLines={5}
                            style={{ lineHeight: 20.25, includeFontPadding: false, fontFamily: 'Roboto' }}
                        >
                            {LOREM_IPSUM}
                        </Text>
                    </View>
                    <View style={{ position: 'absolute', left: 24, right: 24, bottom: 24, height: 48, flexDirection: 'row', gap: 16 }}>
                        <DialogReferenceAction label="Cancel" fill={cancelFill} color={contentColor} onPress={() => setCancelTaps((value) => value + 1)} />
                        <DialogReferenceAction label="Okay" fill={accent} color="#FFFFFF" onPress={() => setConfirmTaps((value) => value + 1)} />
                    </View>
                </View>
            </View>
            {chrome ? <StageStateLabel value={`dialog · Cancel ${cancelTaps} · Okay ${confirmTaps} · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Control Center — pinned ControlCenterContent.kt grid.
 *
 * 68dp tiles with 16dp gutters, 2-span = 152dp, content 320dp wide and 504dp
 * tall (centred), lens 24/-48, saturation 1.5, black@0.05 surface, Default
 * highlight with falloff 2, no outer shadow. The whole wallpaper layer is
 * blurred by 4dp and dimmed by black@0.4, so the captured backdrop is blurred
 * and the dim is folded into each tile's colorControls.
 * ------------------------------------------------------------------ */
const CC_SPACING = 16;
const CC_ITEM = 68;
const CC_TWO_SPAN = CC_ITEM * 2 + CC_SPACING;
const CC_CONTENT_W = CC_TWO_SPAN * 2 + CC_SPACING;
// Three rows of two-span tiles plus the trailing gutter the reference uses
// when centring the content (cursorY ends at 3 * twoSpan + 3 * spacing).
const CC_CONTENT_H = CC_TWO_SPAN * 3 + CC_SPACING * 3;
const CC_DIM_ALPHA = 0.4;
const CC_DIM_SCALE = 1 - CC_DIM_ALPHA;
const CC_DIM_BRIGHTNESS = -(0.5 - CC_DIM_SCALE * 0.5);

interface CcTile {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    icon?: number;
    circles?: { x: number; y: number; accent: boolean; icon: number }[];
}

function buildControlCenterTiles(leftPad: number): CcTile[] {
    const rightCol = leftPad + CC_TWO_SPAN + CC_SPACING;
    const row1 = 0;
    const row2 = CC_TWO_SPAN + CC_SPACING;
    const row3 = row2 + CC_TWO_SPAN + CC_SPACING;
    const inner = 56;
    return [
        {
            id: 'cc-a', x: leftPad, y: row1, w: CC_TWO_SPAN, h: CC_TWO_SPAN,
            circles: [
                { x: leftPad + CC_SPACING, y: row1 + CC_SPACING, accent: false, icon: 19 },
                { x: leftPad + CC_TWO_SPAN - CC_SPACING - inner, y: row1 + CC_SPACING, accent: true, icon: 19 },
                { x: leftPad + CC_SPACING, y: row1 + CC_TWO_SPAN - CC_SPACING - inner, accent: true, icon: 19 },
            ],
        },
        { id: 'cc-b', x: rightCol, y: row1, w: CC_TWO_SPAN, h: CC_TWO_SPAN },
        { id: 'cc-c', x: leftPad, y: row2, w: CC_ITEM, h: CC_ITEM, icon: 24 },
        { id: 'cc-d', x: leftPad + CC_ITEM + CC_SPACING, y: row2, w: CC_ITEM, h: CC_ITEM, icon: 24 },
        { id: 'cc-e', x: leftPad, y: row2 + CC_ITEM + CC_SPACING, w: CC_TWO_SPAN, h: CC_ITEM },
        { id: 'cc-f', x: rightCol, y: row2, w: CC_ITEM, h: CC_TWO_SPAN },
        { id: 'cc-g', x: rightCol + CC_ITEM + CC_SPACING, y: row2, w: CC_ITEM, h: CC_TWO_SPAN },
        { id: 'cc-h', x: leftPad, y: row3, w: CC_TWO_SPAN, h: CC_TWO_SPAN },
        { id: 'cc-i', x: rightCol, y: row3, w: CC_ITEM, h: CC_ITEM, icon: 24 },
        { id: 'cc-j', x: rightCol + CC_ITEM + CC_SPACING, y: row3, w: CC_ITEM, h: CC_ITEM, icon: 24 },
        { id: 'cc-k', x: rightCol, y: row3 + CC_ITEM + CC_SPACING, w: CC_ITEM, h: CC_ITEM, icon: 24 },
    ];
}

const CC_TILE_MATERIAL: Partial<GlassMaterialTokens> = {
    opticsModel: 'referenceParity',
    referenceHighlightStyle: 'default',
    referenceDepthEffect: true,
    radius: CC_ITEM / 2,
    blurRadius: 0,
    refractionHeight: 24,
    refractionAmount: -48,
    saturation: 1.5,
    chromaticAberration: 0,
    highlightAlpha: 0.5,
    highlightWidth: 0.5,
    highlightFalloff: 2,
    highlightAngle: 45,
    highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
    innerShadowStrength: 0,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffsetY: 0,
    // The reference dims the whole wallpaper layer by black@0.4 before the
    // tiles sample it; sampling a translucent scrim would lose energy to
    // premultiplied-alpha decay, so the dim is folded into colorControls.
    contrast: CC_DIM_SCALE,
    brightness: CC_DIM_BRIGHTNESS,
    surfaceColor: { light: 'rgba(0,0,0,0.05)', dark: 'rgba(0,0,0,0.05)' },
};

export function ControlCenterReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const leftPad = Math.max(CC_SPACING, (windowWidth - CC_CONTENT_W) / 2);
    const gridTop = (windowHeight - CC_CONTENT_H) / 2;
    const tiles = useMemo(() => buildControlCenterTiles(leftPad), [leftPad]);
    const accent = dark ? '#0091FF' : '#0088FF';
    return (
        <View style={{ width: '100%', height: windowHeight }}>
            {/* Faithful to ControlCenterContent.kt: the wallpaper layer is
                blurred by 4dp and dimmed by black@0.4 * safeProgress. */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${CC_DIM_ALPHA})` }]} />
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: gridTop, width: '100%', height: CC_CONTENT_H }}>
                {tiles.map((tile) => (
                    <View key={tile.id} style={{ position: 'absolute', left: tile.x, top: tile.y, width: tile.w, height: tile.h }}>
                        <GlassSurface
                            variant="control"
                            positioning="inFlow"
                            sampling="backdrop"
                            interactive={false}
                            pointerEvents="none"
                            materialOverrides={{ ...CC_TILE_MATERIAL, radius: Math.min(tile.w, tile.h) / 2 }}
                            style={{ position: 'absolute', left: 0, top: 0, width: tile.w, height: tile.h, borderRadius: Math.min(tile.w, tile.h) / 2 }}
                        />
                        {tile.icon ? (
                            <View style={[styles.ccCenter, { width: tile.w, height: tile.h }]}>
                                <FlightIcon size={tile.icon} color="#FFFFFF" />
                            </View>
                        ) : null}
                        {tile.circles?.map((circle, index) => (
                            <View
                                key={`${tile.id}-circle-${index}`}
                                style={{
                                    position: 'absolute',
                                    left: circle.x - tile.x,
                                    top: circle.y - tile.y,
                                    width: 56,
                                    height: 56,
                                    borderRadius: 28,
                                    backgroundColor: circle.accent ? accent : 'rgba(255,255,255,0.2)',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <FlightIcon size={circle.icon} color="#FFFFFF" />
                            </View>
                        ))}
                    </View>
                ))}
            </View>
            {chrome ? <StageStateLabel value={`control-center · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

export function MagnifierReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [cardHeight, setCardHeight] = useState(300);
    const onCardLayout = useCallback((event: LayoutChangeEvent) => {
        const height = event.nativeEvent.layout.height;
        setCardHeight((current) => Math.abs(current - height) < 0.5 ? current : height);
    }, []);
    const x = useSharedValue(0);
    const y = useSharedValue(0);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);
    const makeDragGesture = () => Gesture.Pan()
        .onBegin(() => {
            startX.value = x.value;
            startY.value = y.value;
        })
        .onUpdate((event) => {
            x.value = startX.value + event.translationX;
            y.value = startY.value + event.translationY;
        });
    const lensGesture = useMemo(makeDragGesture, [startX, startY, x, y]);
    const cursorGesture = useMemo(makeDragGesture, [startX, startY, x, y]);
    const lensStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
    const magnifierMaterial = useMemo<Partial<GlassMaterialTokens>>(() => ({
        opticsModel: 'referenceParity',
        referenceHighlightStyle: 'default',
        radius: 48,
        blurRadius: 0,
        refractionHeight: 8,
        refractionAmount: -24,
        referenceContentScaleX: 1 / 1.5,
        referenceContentScaleY: 1 / 1.5,
        referenceSampleOffsetY: 80,
        saturation: 1,
        chromaticAberration: 1,
        highlightAlpha: 1,
        highlightWidth: 0.5,
        tintAlpha: 0,
        surfaceColor: { light: 'rgba(0,0,0,0)', dark: 'rgba(0,0,0,0)' },
        innerShadowStrength: 0.15,
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffsetY: 8,
    }), []);
    return (
        <View style={{ width: '100%', minHeight: 470, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
            <View style={{ width: '100%', maxWidth: 400, position: 'relative' }}>
                <StageCard
                    tone={dark ? 'dark' : 'light'}
                    onLayout={onCardLayout}
                    style={{
                        minHeight: 300,
                        borderRadius: 32,
                        padding: 24,
                        backgroundColor: dark ? 'rgba(18,18,18,0.9)' : 'rgba(255,255,255,0.9)',
                    }}
                >
                    <Text
                        size={16}
                        color={dark ? '#FFFFFF' : '#101820'}
                        style={{ lineHeight: 22 }}
                    >
                        Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.
                    </Text>
                </StageCard>
                <GestureDetector gesture={lensGesture}>
                    <Animated.View
                        style={[
                            { position: 'absolute', top: cardHeight / 2 - 128, alignSelf: 'center', width: 128, height: 96 },
                            lensStyle,
                        ]}
                    >
                        <GlassSurface
                            variant="control"
                            positioning="floating"
                            sampling="backdrop"
                            samplingSource="routeScene"
                            materialOverrides={magnifierMaterial}
                            animatedStyle={lensStyle}
                            style={{ width: 128, height: 96, borderRadius: 48 }}
                        />
                    </Animated.View>
                </GestureDetector>
                <GestureDetector gesture={cursorGesture}>
                    <Animated.View
                        style={[
                            {
                                position: 'absolute',
                                top: cardHeight / 2 - 12,
                                left: '50%',
                                width: 4,
                                height: 24,
                                marginLeft: -2,
                                borderRadius: 2,
                                backgroundColor: dark ? '#0091FF' : '#0088FF',
                            },
                            lensStyle,
                        ]}
                    />
                </GestureDetector>
            </View>
            {chrome ? <StageStateLabel value={`magnifier · 1.5× scene zoom · 80dp sample offset · drag lens or cursor · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Progressive blur — pinned ProgressiveBlurContent.kt band.
 *
 * A full-width 128dp band centred vertically. The pinned renderer samples
 * the WALLPAPER (not the scene) with a 9-tap disc of radius 4dp and outputs
 * premultiplied `mix(blurred * a, tint * a, 0.8)` where
 *   a = smoothstep(size.y, size.y * 0.5, localY)
 * i.e. fully opaque down to the band's midpoint, then a smooth ramp to zero
 * at the bottom edge. Light tint is white, dark tint #808080; the label is
 * 16px `alpha-masked progressive blur` with a contrasting halo.
 *
 * Reproduced with Skia: the wallpaper is drawn cover-fit through a Gaussian
 * blur (sigma ~1.4, the equivalent of the 9-tap radius-4 disc) inside an
 * alpha mask that carries the smoothstep ramp, with the tint laid over it at
 * intensity 0.8 so the mask fades both together.
 * ------------------------------------------------------------------ */
const PB_HEIGHT = 128;
const PB_BLUR_SIGMA = 1.4;
const PB_TINT_INTENSITY = 0.8;
const PB_MASK_STOPS = [0, 0.5, 0.625, 0.75, 0.875, 1];
// smoothstep((128 - y) / 64) sampled at the stop positions.
const PB_MASK_ALPHAS = [1, 1, 0.896, 0.5, 0.104, 0];

function pbMaskColor(alpha: number) {
    return `rgba(255,255,255,${alpha})`;
}

export function ProgressiveBlurReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const { width, height } = useWindowDimensions();
    const bandY = (height - PB_HEIGHT) / 2;
    const wallpaper = useImage(require('../../../assets/images/liquid-glass-reference-fixture.png'));
    const tint = dark ? '#808080' : '#FFFFFF';
    const contentColor = dark ? '#FFFFFF' : '#000000';
    const halo = dark
        ? { color: 'rgba(255,255,255,0.55)', radius: 16 * 0.16 }
        : { color: 'rgba(0,0,0,0.28)', radius: 16 * 0.1 };
    return (
        <View style={{ width: '100%', height }}>
            {wallpaper ? (
                <Canvas style={{ position: 'absolute', left: 0, top: bandY, width, height: PB_HEIGHT }}>
                    <Mask
                        mask={
                            <Rect x={0} y={0} width={width} height={PB_HEIGHT}>
                                <LinearGradient
                                    start={vec(0, 0)}
                                    end={vec(0, PB_HEIGHT)}
                                    colors={PB_MASK_ALPHAS.map(pbMaskColor)}
                                    positions={PB_MASK_STOPS}
                                />
                            </Rect>
                        }
                    >
                        <SkiaImage image={wallpaper} x={0} y={-bandY} width={width} height={height} fit="cover">
                            <Blur blur={PB_BLUR_SIGMA} />
                        </SkiaImage>
                        <Rect x={0} y={0} width={width} height={PB_HEIGHT} color={tint} opacity={PB_TINT_INTENSITY} />
                    </Mask>
                </Canvas>
            ) : null}
            <View
                style={{
                    position: 'absolute',
                    left: 0,
                    top: bandY,
                    width,
                    height: PB_HEIGHT,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <Text
                    size={16}
                    color={contentColor}
                    style={{
                        includeFontPadding: false,
                        textAlign: 'center',
                        textShadowColor: halo.color,
                        textShadowRadius: halo.radius,
                        textShadowOffset: { width: 0, height: 0 },
                    }}
                >
                    alpha-masked progressive blur
                </Text>
            </View>
            {chrome ? <StageStateLabel value={`progressive-blur · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Text glass — text and glass composition.
 * ------------------------------------------------------------------ */
export function TextGlassReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const theme = useTheme();
    return (
        <View style={{ width: '100%', alignItems: 'center', gap: 18 }}>
            <GlassSurface
                variant="surface"
                positioning="inFlow"
                sampling="backdrop"
                samplingSource="themeBackdrop"
                materialOverrides={{
                    opticsModel: 'referenceParity',
                    referenceHighlightStyle: 'default',
                    radius: 28,
                    blurRadius: 4,
                    refractionHeight: 14,
                    refractionAmount: -28,
                    saturation: 1.35,
                    chromaticAberration: 1,
                    highlightAlpha: 0.6,
                    highlightWidth: 0.5,
                    tintAlpha: 0,
                    surfaceColor: { light: 'rgba(255,255,255,0.08)', dark: 'rgba(255,255,255,0.06)' },
                    innerShadowStrength: 0.12,
                    shadowOpacity: 0.1,
                    shadowRadius: 24,
                    shadowOffsetY: 4,
                }}
                style={{ width: '90%', maxWidth: 350, height: 168, borderRadius: 28 }}
            >
                <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 4 }}>
                    <Text type="title1" weight="bold" color={theme.colors.onGlass}>Liquid Text</Text>
                    <Text type="body2" color={theme.colors.onGlassSecondary}>文字与玻璃图层的合成顺序</Text>
                </View>
            </GlassSurface>
            <View style={{ flexDirection: 'row', gap: 10 }}>
                {['Aa', '字', '12:30'].map((label) => (
                    <GlassSurface
                        key={label}
                        variant="control"
                        positioning="inFlow"
                        sampling="backdrop"
                        samplingSource="themeBackdrop"
                        portalContent={<Text type="title4" weight="medium" color={dark ? '#FFFFFF' : '#000000'}>{label}</Text>}
                        style={{ width: 76, height: 56, borderRadius: 18 }}
                    >
                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                            <Text type="title4" weight="medium" color="transparent">{label}</Text>
                        </View>
                    </GlassSurface>
                ))}
            </View>
            {chrome ? <StageStateLabel value={`text-glass · body + portal labels · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Adaptive luminance glass — pinned AdaptiveLuminanceGlassContent.kt.
 *
 * A 160dp glass square (radius 24, lens 24/-80, Plain highlight 0.38) whose
 * brightness / contrast / blur follow the measured average luminance of the
 * glass region. The original samples its own rendered output in a loop until
 * it settles; the fixture is that fixed point, so the stage renders the
 * converged material directly. Reading the square back from
 * fixture-AdaptiveLuminanceGlass.png by fitting the state formula against the
 * glass interior gives 0.70 (residual 1.0/255), which maps to
 *   rawL = 0.40, l = rawL^2 = 0.16
 *   brightness = lerp(0.1, 0.5, l) = 0.164
 *   contrast   = lerp(1, 0, l)     = 0.84
 *   blur       = lerp(8, 16, l)    = 9.28dp
 * with black content on the label (luminance > 0.5 regardless of theme).
 * ------------------------------------------------------------------ */
const ALG_SIZE = 160;
const ALG_LUMINANCE = 0.7;

function adaptiveLuminanceMaterial(): Partial<GlassMaterialTokens> {
    const raw = ALG_LUMINANCE * 2 - 1;
    const shaped = Math.sign(raw) * raw * raw;
    const brightness = shaped > 0 ? 0.1 + 0.4 * shaped : 0.1 - 0.3 * -shaped;
    const contrast = shaped > 0 ? 1 - shaped : 1;
    const blur = shaped > 0 ? 8 + 8 * shaped : 8 - 6 * -shaped;
    return {
        opticsModel: 'referenceParity',
        referenceHighlightStyle: 'plain',
        referenceDepthEffect: true,
        radius: 24,
        blurRadius: blur,
        refractionHeight: 24,
        refractionAmount: -ALG_SIZE / 2,
        saturation: 1.5,
        chromaticAberration: 0,
        highlightAlpha: 0.38,
        highlightWidth: 0.5,
        highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
        innerShadowStrength: 0,
        shadowOpacity: 0,
        shadowRadius: 0,
        shadowOffsetY: 0,
        brightness,
        contrast,
        surfaceColor: { light: 'rgba(0,0,0,0)', dark: 'rgba(0,0,0,0)' },
    };
}

export function AdaptiveLuminanceReferenceStage({ chrome }: ReferenceStageProps) {
    const { width, height } = useWindowDimensions();
    const material = useMemo(adaptiveLuminanceMaterial, []);
    const x = (width - ALG_SIZE) / 2;
    const y = (height - ALG_SIZE) / 2;
    // contentColor is Black when luminance > 0.5, White otherwise, regardless of theme.
    const contentColor = ALG_LUMINANCE > 0.5 ? '#000000' : '#FFFFFF';
    return (
        <View style={{ width: '100%', height }}>
            <View style={{ position: 'absolute', left: x, top: y, width: ALG_SIZE, height: ALG_SIZE }}>
                <GlassSurface
                    variant="surface"
                    positioning="inFlow"
                    sampling="backdrop"
                    interactive={false}
                    pointerEvents="none"
                    materialOverrides={material}
                    style={{ position: 'absolute', left: 0, top: 0, width: ALG_SIZE, height: ALG_SIZE, borderRadius: 24 }}
                />
                <View style={styles.algLabel}>
                    <Text
                        size={16}
                        color={contentColor}
                        style={{
                            includeFontPadding: false,
                            textAlign: 'center',
                            // Pinned rasteriser draws the label with a single
                            // fillText, so the "\n" collapses to a space and a
                            // 'dark' halo of rgba(0,0,0,0.28) at fontSize * 0.1
                            // wraps the glyphs.
                            textShadowColor: 'rgba(0,0,0,0.28)',
                            textShadowRadius: 16 * 0.1,
                            textShadowOffset: { width: 0, height: 0 },
                        }}
                    >
                        {`luminance: ${Math.round(ALG_LUMINANCE * 100) / 100}`}
                    </Text>
                </View>
            </View>
            {chrome ? <StageStateLabel value={`adaptive-luminance · ${Math.round(ALG_LUMINANCE * 100) / 100}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Glass playground — pinned GlassPlaygroundContent.kt.
 *
 * A 256dp transformable glass square (radius 64, lens 25.6/-51.2, Plain
 * highlight 0.38) centred in the space above the button row, a 372dp control
 * sheet with five labelled sliders, and two orange 56dp circular buttons
 * (expand / reset) at the bottom.
 * ------------------------------------------------------------------ */
const GP_SQUARE = 256;
const GP_SHEET_X = 16;
const GP_SHEET_PAD = 24;
const GP_ROW_H = 68;
const GP_BTN = 56;
const GP_BOTTOM_SPACE = 20 + GP_BTN + 12;
const GP_ORANGE = '#FF8D28';

const GP_SHEET_MATERIAL: Partial<GlassMaterialTokens> = {
    opticsModel: 'referenceParity',
    referenceHighlightStyle: 'plain',
    radius: 32,
    blurRadius: 4,
    refractionHeight: 16,
    refractionAmount: -32,
    saturation: 1.5,
    chromaticAberration: 0,
    highlightAlpha: 0.38,
    highlightWidth: 0.5,
    highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
    innerShadowStrength: 0,
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffsetY: 4,
    surfaceColor: { light: 'rgba(250,250,250,0.4)', dark: 'rgba(18,18,18,0.4)' },
};

const GP_SQUARE_MATERIAL: Partial<GlassMaterialTokens> = {
    opticsModel: 'referenceParity',
    referenceHighlightStyle: 'plain',
    referenceDepthEffect: true,
    radius: GP_SQUARE / 2 / 2,
    blurRadius: 0,
    refractionHeight: 25.6,
    refractionAmount: -51.2,
    saturation: 1.5,
    chromaticAberration: 0,
    highlightAlpha: 0.38,
    highlightWidth: 0.5,
    highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
    innerShadowStrength: 0,
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffsetY: 4,
    surfaceColor: { light: 'rgba(0,0,0,0)', dark: 'rgba(0,0,0,0)' },
};

const GP_BUTTON_MATERIAL: Partial<GlassMaterialTokens> = {
    opticsModel: 'referenceParity',
    referenceHighlightStyle: 'default',
    radius: GP_BTN / 2,
    blurRadius: 2,
    refractionHeight: 12,
    refractionAmount: -24,
    saturation: 1.5,
    chromaticAberration: 0,
    highlightAlpha: 0.5,
    highlightWidth: 0.5,
    highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
    innerShadowStrength: 0,
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffsetY: 4,
    surfaceColor: { light: 'rgba(0,0,0,0)', dark: 'rgba(0,0,0,0)' },
};

const GP_SLIDERS = [
    { key: 'cornerRadius', label: 'Corner radius', value: 0.5 },
    { key: 'blurRadius', label: 'Blur radius', value: 0 },
    { key: 'refractionHeight', label: 'Refraction height', value: 0.2 },
    { key: 'refractionAmount', label: 'Refraction amount', value: 0.2 },
    { key: 'chromaticAberration', label: 'Chromatic aberration', value: 0 },
] as const;

function SvgPathIcon({ path, size, color }: { path: string; size: number; color: string }) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
            <Path d={path} fill={color} />
        </Svg>
    );
}

const GP_EXPAND_MORE = 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z';
const GP_REFRESH = 'M17.65 6.35A7.958 7.958 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z';

export function PlaygroundReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const { width, height } = useWindowDimensions();
    const sheetW = width - GP_SHEET_X * 2;
    const sheetH = GP_SHEET_PAD + GP_SLIDERS.length * GP_ROW_H - 16 + GP_SHEET_PAD;
    const sheetY = height - GP_BOTTOM_SPACE - sheetH;
    const trackW = sheetW - GP_SHEET_PAD * 2;
    const squareY = (height - GP_BOTTOM_SPACE - GP_SQUARE) / 2;
    const labelColor = dark ? '#FFFFFF' : '#000000';
    const [values, setValues] = useState<Record<string, number>>(() =>
        Object.fromEntries(GP_SLIDERS.map((slider) => [slider.key, slider.value])),
    );
    const setValue = useCallback((key: string, next: number) => {
        setValues((prev) => ({ ...prev, [key]: next }));
    }, []);
    const radius = (GP_SQUARE / 2) * (values.cornerRadius ?? 0.5);
    return (
        <View style={{ width: '100%', height }}>
            <View style={{ position: 'absolute', left: (width - GP_SQUARE) / 2, top: squareY, width: GP_SQUARE, height: GP_SQUARE }}>
                <GlassSurface
                    variant="surface"
                    positioning="inFlow"
                    sampling="backdrop"
                    interactive={false}
                    pointerEvents="none"
                    materialOverrides={{ ...GP_SQUARE_MATERIAL, radius }}
                    style={{ position: 'absolute', left: 0, top: 0, width: GP_SQUARE, height: GP_SQUARE, borderRadius: radius }}
                />
            </View>
            <View style={{ position: 'absolute', left: GP_SHEET_X, top: sheetY, width: sheetW, height: sheetH }}>
                <GlassSurface
                    variant="card"
                    positioning="inFlow"
                    sampling="backdrop"
                    interactive={false}
                    pointerEvents="none"
                    materialOverrides={GP_SHEET_MATERIAL}
                    style={{ position: 'absolute', left: 0, top: 0, width: sheetW, height: sheetH, borderRadius: 32 }}
                />
                {GP_SLIDERS.map((slider, index) => {
                    const rowY = GP_SHEET_PAD + index * GP_ROW_H;
                    return (
                        <View key={slider.key}>
                            <View style={{ position: 'absolute', left: GP_SHEET_PAD, top: rowY, width: trackW, height: 16, justifyContent: 'center' }}>
                                <Text size={13} color={labelColor} style={{ includeFontPadding: false }}>
                                    {slider.label}
                                </Text>
                            </View>
                            <ReferenceSlider
                                fraction={values[slider.key] ?? 0}
                                onValueChange={(next) => setValue(slider.key, next)}
                                accessibilityLabel={slider.label}
                                style={{ position: 'absolute', left: GP_SHEET_PAD, top: rowY + 16 + 12, width: trackW }}
                            />
                        </View>
                    );
                })}
            </View>
            <View style={{ position: 'absolute', left: 20, top: height - 20 - GP_BTN, width: GP_BTN, height: GP_BTN }}>
                <GlassSurface
                    variant="surface"
                    positioning="inFlow"
                    sampling="backdrop"
                    interactive={false}
                    pointerEvents="none"
                    materialOverrides={GP_BUTTON_MATERIAL}
                    tintColor={GP_ORANGE}
                    style={{ position: 'absolute', left: 0, top: 0, width: GP_BTN, height: GP_BTN, borderRadius: GP_BTN / 2 }}
                />
                <View style={styles.gpIconCenter}>
                    <SvgPathIcon path={GP_EXPAND_MORE} size={32} color="#FFFFFF" />
                </View>
            </View>
            <View style={{ position: 'absolute', left: width - 20 - GP_BTN, top: height - 20 - GP_BTN, width: GP_BTN, height: GP_BTN }}>
                <GlassSurface
                    variant="surface"
                    positioning="inFlow"
                    sampling="backdrop"
                    interactive={false}
                    pointerEvents="none"
                    materialOverrides={GP_BUTTON_MATERIAL}
                    tintColor={GP_ORANGE}
                    style={{ position: 'absolute', left: 0, top: 0, width: GP_BTN, height: GP_BTN, borderRadius: GP_BTN / 2 }}
                />
                <View style={styles.gpIconCenter}>
                    <SvgPathIcon path={GP_REFRESH} size={32} color="#FFFFFF" />
                </View>
            </View>
            {chrome ? <StageStateLabel value={`playground · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Scroll container — pinned ScrollContainerContent.kt list.
 *
 * Twenty 160dp cards (radius 32, lens 16/-32, saturation 1.5, transparent
 * surface, Default highlight, default shadow) in a vertical scroll, starting
 * at y=80 with 16dp gutters. The original applies vibrancy + lens only, so
 * the cards carry no blur.
 * ------------------------------------------------------------------ */
const SC_CARD_COUNT = 20;
const SC_PAD = 16;
const SC_CARD_H = 160;
const SC_SPACING = 16;

const SC_CARD_MATERIAL: Partial<GlassMaterialTokens> = {
    opticsModel: 'referenceParity',
    referenceHighlightStyle: 'default',
    radius: 32,
    blurRadius: 0,
    refractionHeight: 16,
    refractionAmount: -32,
    saturation: 1.5,
    chromaticAberration: 0,
    highlightAlpha: 0.5,
    highlightWidth: 0.5,
    highlightColor: { light: '#FFFFFF', dark: '#FFFFFF' },
    innerShadowStrength: 0,
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffsetY: 4,
    surfaceColor: { light: 'rgba(0,0,0,0)', dark: 'rgba(0,0,0,0)' },
};

export function ScrollContainerReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const { width } = useWindowDimensions();
    const cardW = width - SC_PAD * 2;
    const cards = useMemo(() => Array.from({ length: SC_CARD_COUNT }, (_, index) => index), []);
    return (
        <View style={{ width: '100%', height: '100%' }}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                style={{ width: '100%', height: '100%' }}
                contentContainerStyle={{ paddingTop: 80, paddingBottom: 16 }}
            >
                {cards.map((index) => (
                    <View
                        key={index}
                        style={{
                            width: cardW,
                            height: SC_CARD_H,
                            marginLeft: SC_PAD,
                            marginBottom: SC_SPACING,
                        }}
                    >
                        <GlassSurface
                            variant="card"
                            positioning="inFlow"
                            sampling="backdrop"
                            interactive={false}
                            pointerEvents="none"
                            materialOverrides={SC_CARD_MATERIAL}
                            style={{ position: 'absolute', left: 0, top: 0, width: cardW, height: SC_CARD_H, borderRadius: 32 }}
                        />
                    </View>
                ))}
            </ScrollView>
            {chrome ? <StageStateLabel value={`scroll-container · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

export const REFERENCE_STAGE_COMPONENTS: Record<string, React.ComponentType<ReferenceStageProps>> = {
    button: ButtonReferenceStage,
    toggle: ToggleReferenceStage,
    slider: SliderReferenceStage,
    'bottom-tabs': BottomTabsReferenceStage,
    dialog: DialogReferenceStage,
    'control-center': ControlCenterReferenceStage,
    magnifier: MagnifierReferenceStage,
    'progressive-blur': ProgressiveBlurReferenceStage,
    'text-glass': TextGlassReferenceStage,
    'adaptive-luminance': AdaptiveLuminanceReferenceStage,
    playground: PlaygroundReferenceStage,
    'scroll-container': ScrollContainerReferenceStage,
};

const styles = StyleSheet.create({
    algLabel: {
        position: 'absolute',
        left: 0,
        top: 0,
        width: ALG_SIZE,
        height: ALG_SIZE,
        alignItems: 'center',
        justifyContent: 'center',
    },
    gpIconCenter: {
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ccCenter: {
        alignItems: 'center',
        justifyContent: 'center',
    },
});

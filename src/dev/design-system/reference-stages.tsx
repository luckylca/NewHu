import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import {
    Button,
    GlassButton,
    Icon,
    ReferenceSlider,
    ReferenceTabBar,
    Slider,
    Switch,
} from '@/src/ui';
import { Text } from '@/src/ui/primitives';
import { useTheme } from '@/src/ui/theme';
import { GlassSurface, GlassTabBar } from '@newhu/react-native-liquid-glass';
import type { GlassMaterialTokens } from '@newhu/react-native-liquid-glass';
import { StageExtras, StageStateLabel } from './shared';

export interface ReferenceStageProps {
    dark: boolean;
    /** When false the stage renders only the parity block (clean captures). */
    chrome: boolean;
}

function StageCard({ children, tone = 'light', style }: { children: React.ReactNode; tone?: 'light' | 'dark' | 'clear'; style?: object }) {
    return (
        <View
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
                <GlassButton appearance="transparent" samplingSource="themeBackdrop" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Transparent Liquid Button
                </GlassButton>
                <GlassButton appearance="surface" samplingSource="themeBackdrop" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Surface Liquid Button
                </GlassButton>
                <GlassButton appearance="tinted" samplingSource="themeBackdrop" tintColor="#0088FF" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Tinted Liquid Button
                </GlassButton>
                <GlassButton appearance="tinted" samplingSource="themeBackdrop" tintColor="#FF8D28" size="large" onPress={() => setTaps((value) => value + 1)}>
                    Tinted Liquid Button
                </GlassButton>
            </View>
            {chrome ? (
                <StageExtras>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <GlassButton appearance="surface" samplingSource="themeBackdrop" size="small">S</GlassButton>
                        <GlassButton appearance="surface" samplingSource="themeBackdrop" size="medium">M</GlassButton>
                        <GlassButton appearance="surface" samplingSource="themeBackdrop" size="large">L</GlassButton>
                        <GlassButton appearance="surface" samplingSource="themeBackdrop" size="medium" disabled>Disabled</GlassButton>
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
                    <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, bottom: 24, height: 48, flexDirection: 'row', gap: 16 }}>
                        <View style={{ flex: 1, borderRadius: 24, backgroundColor: cancelFill, alignItems: 'center', justifyContent: 'center' }}>
                            <Text size={16} color={contentColor} style={{ includeFontPadding: false }}>Cancel</Text>
                        </View>
                        <View style={{ flex: 1, borderRadius: 24, backgroundColor: accent, alignItems: 'center', justifyContent: 'center' }}>
                            <Text size={16} color="#FFFFFF" style={{ includeFontPadding: false }}>Okay</Text>
                        </View>
                    </View>
                </View>
            </View>
            {chrome ? <StageStateLabel value={`dialog · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Control Center — grouped native glass tiles.
 * ------------------------------------------------------------------ */
const CONTROL_TILES = [
    { id: 'wifi', label: '无线局域网', icon: 'wifi', accent: '#1E6BFF' },
    { id: 'bluetooth', label: '蓝牙', icon: 'bluetooth', accent: '#1E6BFF' },
    { id: 'airdrop', label: '隔空投送', icon: 'access-point', accent: '#1E6BFF' },
    { id: 'focus', label: '专注模式', icon: 'moon-waning-crescent', accent: '#7A4DD8' },
] as const;

export function ControlCenterReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [enabled, setEnabled] = useState<Record<string, boolean>>({ wifi: true, bluetooth: true, airdrop: false, focus: false });
    const tileMaterial = useMemo<Partial<GlassMaterialTokens>>(() => ({
        opticsModel: 'referenceParity',
        referenceHighlightStyle: 'ambient',
        radius: 22,
        blurRadius: 12,
        refractionHeight: 8,
        refractionAmount: -16,
        saturation: 1.2,
        chromaticAberration: 1,
        highlightAlpha: 0.6,
        highlightWidth: 0.5,
        tintAlpha: 0,
        surfaceColor: { light: 'rgba(255,255,255,0.18)', dark: 'rgba(255,255,255,0.10)' },
        innerShadowStrength: 0.12,
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffsetY: 3,
    }), []);
    return (
        <View style={{ width: '94%', maxWidth: 360, alignItems: 'center', gap: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                {CONTROL_TILES.map((tile) => {
                    const active = enabled[tile.id] === true;
                    return (
                        <Pressable
                            key={tile.id}
                            accessibilityRole="switch"
                            accessibilityState={{ checked: active }}
                            onPress={() => setEnabled((current) => ({ ...current, [tile.id]: !active }))}
                            style={{ width: 158 }}
                        >
                            <GlassSurface
                                variant="control"
                                positioning="inFlow"
                                sampling="backdrop"
                                samplingSource="themeBackdrop"
                                materialOverrides={tileMaterial}
                                style={{ height: 92, borderRadius: 22 }}
                            >
                                <View style={{ flex: 1, padding: 14, justifyContent: 'space-between' }}>
                                    <View
                                        style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: 16,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: active ? tile.accent : dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)',
                                        }}
                                    >
                                        <Icon name={tile.icon} size={19} color="#FFFFFF" />
                                    </View>
                                    <Text type="footnote1" weight="medium" color={dark ? '#FFFFFF' : '#101820'}>{tile.label}</Text>
                                </View>
                            </GlassSurface>
                        </Pressable>
                    );
                })}
            </View>
            <GlassSurface
                variant="surface"
                positioning="inFlow"
                sampling="backdrop"
                samplingSource="themeBackdrop"
                materialOverrides={tileMaterial}
                style={{ width: '100%', height: 96, borderRadius: 24 }}
            >
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
                    <Icon name="play-circle" size={40} color={dark ? '#FFFFFF' : '#101820'} />
                    <View style={{ flex: 1 }}>
                        <Text type="body1" weight="medium" color={dark ? '#FFFFFF' : '#101820'}>Now Playing</Text>
                        <Text type="footnote2" color={dark ? 'rgba(255,255,255,0.65)' : 'rgba(16,24,32,0.6)'}>Liquid Glass Control Center</Text>
                    </View>
                </View>
            </GlassSurface>
            {chrome ? <StageStateLabel value={`control-center · ${CONTROL_TILES.filter((tile) => enabled[tile.id]).length} active`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Magnifier — draggable refraction lens over live text.
 * ------------------------------------------------------------------ */
export function MagnifierReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const x = useSharedValue(0);
    const y = useSharedValue(0);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);
    const gesture = Gesture.Pan()
        .onBegin(() => {
            startX.value = x.value;
            startY.value = y.value;
        })
        .onUpdate((event) => {
            x.value = startX.value + event.translationX;
            y.value = startY.value + event.translationY;
        });
    const lensStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
    const magnifierMaterial = useMemo<Partial<GlassMaterialTokens>>(() => ({
        opticsModel: 'referenceParity',
        referenceHighlightStyle: 'default',
        radius: 48,
        blurRadius: 0,
        refractionHeight: 18,
        refractionAmount: -42,
        saturation: 1,
        chromaticAberration: 1,
        highlightAlpha: 0.8,
        highlightWidth: 0.5,
        tintAlpha: 0,
        surfaceColor: { light: 'rgba(255,255,255,0.04)', dark: 'rgba(255,255,255,0.04)' },
        innerShadowStrength: 0.08,
        shadowOpacity: 0.14,
        shadowRadius: 18,
        shadowOffsetY: 5,
    }), []);
    return (
        <View style={{ width: '100%', alignItems: 'center' }}>
            <StageCard tone="light" style={{ width: '88%', maxWidth: 340 }}>
                <Text type="title4" weight="medium" color="#101820">Magnifier scene</Text>
                <Text type="body2" color="rgba(16,24,32,0.72)" style={{ marginTop: 8, lineHeight: 22 }}>
                    拖动下方玻璃透镜，观察边缘折射与高光如何随背景移动。参考实现的 1.5×
                    内容缩放需要原生 contentScale 通道，当前阶段验证的是边缘折射与跟随。
                </Text>
                <View style={{ flexDirection: 'row', gap: 4, marginTop: 14 }}>
                    {Array.from({ length: 14 }, (_, index) => (
                        <View key={index} style={{ flex: 1, height: 28, backgroundColor: index % 2 ? '#102030' : '#E95858' }} />
                    ))}
                </View>
            </StageCard>
            <View style={{ height: 200, width: 220, alignItems: 'center', justifyContent: 'center' }}>
                <GestureDetector gesture={gesture}>
                    <Animated.View style={[{ width: 96, height: 96 }, lensStyle]}>
                        <GlassSurface
                            variant="control"
                            positioning="inFlow"
                            sampling="backdrop"
                            samplingSource="themeBackdrop"
                            materialOverrides={magnifierMaterial}
                            style={{ width: 96, height: 96, borderRadius: 48 }}
                        />
                    </Animated.View>
                </GestureDetector>
            </View>
            {chrome ? <StageStateLabel value={`magnifier · drag lens · ${dark ? 'dark' : 'light'}`} /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Progressive blur — composed gradient of real blurred strips.
 * ------------------------------------------------------------------ */
export function ProgressiveBlurReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const theme = useTheme();
    const strips = [0, 2, 4, 7, 10, 14];
    return (
        <View style={{ width: '100%', alignItems: 'center', gap: 12 }}>
            <View style={{ width: '90%', maxWidth: 360, borderRadius: 20, overflow: 'hidden' }}>
                {strips.map((blur, index) => (
                    <GlassSurface
                        key={blur}
                        variant="surface"
                        positioning="inFlow"
                        sampling="backdrop"
                        samplingSource="themeBackdrop"
                        materialOverrides={{
                            opticsModel: 'referenceParity',
                            radius: 0,
                            blurRadius: blur,
                            refractionHeight: 0,
                            refractionAmount: 0,
                            saturation: 1,
                            chromaticAberration: 0,
                            highlightAlpha: 0,
                            tintAlpha: 0.1,
                            surfaceColor: { light: 'rgba(255,255,255,0.06)', dark: 'rgba(255,255,255,0.04)' },
                            innerShadowStrength: 0,
                            shadowOpacity: 0,
                            shadowRadius: 0,
                            shadowOffsetY: 0,
                        }}
                        style={{ height: 44 }}
                    >
                        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 14 }}>
                            <Text
                                type="footnote1"
                                weight="medium"
                                color={index < 2 || index > 4 ? '#FFFFFF' : theme.colors.onGlass}
                            >
                                alpha-masked progressive blur · {blur}dp
                            </Text>
                        </View>
                    </GlassSurface>
                ))}
            </View>
            <Text size={11} color="rgba(255,255,255,0.85)" style={{ textAlign: 'center', paddingHorizontal: 24 }}>
                参考页面使用单条 alpha 遮罩渐变。这里用逐级 blur 的真实玻璃条带组合出相同的视觉梯度，
                属于 scene composition，不是独立原生组件。
            </Text>
            {chrome ? <StageStateLabel value={`progressive-blur · ${strips.length} strips · composed`} /> : null}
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
 * Adaptive luminance — same material over light and dark scenes.
 * ------------------------------------------------------------------ */
export function AdaptiveLuminanceReferenceStage({ chrome }: ReferenceStageProps) {
    return (
        <View style={{ width: '100%', alignItems: 'center', gap: 12 }}>
            {([
                { label: 'Light scene', background: '#F3F6FB', content: '#101820' },
                { label: 'Dark scene', background: '#0D1117', content: '#FFFFFF' },
            ] as const).map((scene) => (
                <View key={scene.label} style={{ width: '90%', maxWidth: 350, borderRadius: 24, overflow: 'hidden', backgroundColor: scene.background, padding: 16, gap: 12 }}>
                    <Text type="footnote1" weight="medium" color={scene.content}>{scene.label}</Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1, height: 84 }}>
                            <GlassSurface
                                variant="surface"
                                positioning="inFlow"
                                sampling="backdrop"
                                samplingSource="themeBackdrop"
                                materialOverrides={{
                                    opticsModel: 'referenceParity',
                                    radius: 20,
                                    blurRadius: 10,
                                    refractionHeight: 8,
                                    refractionAmount: -16,
                                    saturation: 1.15,
                                    chromaticAberration: 1,
                                    highlightAlpha: 0.7,
                                    highlightWidth: 0.5,
                                    tintAlpha: 0,
                                    surfaceColor: { light: 'rgba(255,255,255,0.22)', dark: 'rgba(255,255,255,0.12)' },
                                    innerShadowStrength: 0.1,
                                    shadowOpacity: 0.08,
                                    shadowRadius: 14,
                                    shadowOffsetY: 3,
                                }}
                                style={{ flex: 1, borderRadius: 20 }}
                            />
                        </View>
                        <View style={{ flex: 1, height: 84 }}>
                            <GlassSurface
                                variant="surface"
                                positioning="inFlow"
                                sampling="backdrop"
                                samplingSource="themeBackdrop"
                                materialOverrides={{
                                    opticsModel: 'referenceParity',
                                    radius: 20,
                                    blurRadius: 10,
                                    refractionHeight: 8,
                                    refractionAmount: -16,
                                    saturation: 1.15,
                                    chromaticAberration: 1,
                                    highlightAlpha: 0.35,
                                    highlightWidth: 0.5,
                                    tintAlpha: 0,
                                    surfaceColor: { light: 'rgba(255,255,255,0.06)', dark: 'rgba(255,255,255,0.04)' },
                                    innerShadowStrength: 0.06,
                                    shadowOpacity: 0.05,
                                    shadowRadius: 10,
                                    shadowOffsetY: 2,
                                }}
                                style={{ flex: 1, borderRadius: 20 }}
                            />
                        </View>
                    </View>
                </View>
            ))}
            {chrome ? <StageStateLabel value="adaptive-luminance · scene comparison" /> : null}
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Playground — live material controls.
 * ------------------------------------------------------------------ */
export function PlaygroundReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const [blur, setBlur] = useState(6);
    const [refraction, setRefraction] = useState(-24);
    const [saturation, setSaturation] = useState(1.4);
    const [dispersion, setDispersion] = useState(1);
    const material = useMemo<Partial<GlassMaterialTokens>>(() => ({
        opticsModel: 'referenceParity',
        referenceHighlightStyle: 'default',
        radius: 32,
        blurRadius: blur,
        refractionHeight: 12,
        refractionAmount: refraction,
        saturation,
        chromaticAberration: dispersion,
        highlightAlpha: 0.7,
        highlightWidth: 0.5,
        tintAlpha: 0,
        surfaceColor: { light: 'rgba(255,255,255,0.12)', dark: 'rgba(255,255,255,0.08)' },
        innerShadowStrength: 0.12,
        shadowOpacity: 0.1,
        shadowRadius: 24,
        shadowOffsetY: 4,
    }), [blur, dispersion, refraction, saturation]);
    return (
        <View style={{ width: '100%', alignItems: 'center', gap: 14 }}>
            <GlassSurface
                variant="surface"
                positioning="inFlow"
                sampling="backdrop"
                samplingSource="themeBackdrop"
                materialOverrides={material}
                style={{ width: '88%', maxWidth: 340, height: 150, borderRadius: 32 }}
            >
                <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
                    <Text type="title3" weight="medium" color={dark ? '#FFFFFF' : '#101820'}>Glass Playground</Text>
                    <Text type="footnote2" color={dark ? 'rgba(255,255,255,0.7)' : 'rgba(16,24,32,0.65)'}>
                        blur {blur}dp · refraction {refraction}dp · saturation {saturation.toFixed(2)}
                    </Text>
                </View>
            </GlassSurface>
            <View style={{ width: '88%', maxWidth: 340, gap: 10 }}>
                <PlaygroundSlider label={`Blur ${blur}`} value={blur} minimum={0} maximum={20} step={1} onChange={setBlur} />
                <PlaygroundSlider label={`Refraction ${refraction}`} value={refraction} minimum={-48} maximum={0} step={2} onChange={setRefraction} />
                <PlaygroundSlider label={`Saturation ${saturation.toFixed(2)}`} value={saturation} minimum={0.5} maximum={2} step={0.05} onChange={setSaturation} />
                <Row gap={10}>
                    <Button onPress={() => setDispersion((value) => (value > 0.5 ? 0 : 1))}>
                        {dispersion > 0.5 ? '色散 On' : '色散 Off'}
                    </Button>
                </Row>
            </View>
            {chrome ? <StageStateLabel value={`playground · blur ${blur} · refraction ${refraction} · sat ${saturation.toFixed(2)}`} /> : null}
        </View>
    );
}

function PlaygroundSlider({
    label,
    value,
    minimum,
    maximum,
    step,
    onChange,
}: {
    label: string;
    value: number;
    minimum: number;
    maximum: number;
    step: number;
    onChange: (value: number) => void;
}) {
    return (
        <View style={{ gap: 6 }}>
            <Text size={11} color="rgba(255,255,255,0.9)">{label}</Text>
            <Slider value={value} minimumValue={minimum} maximumValue={maximum} step={step} onValueChange={onChange} />
        </View>
    );
}

/* ------------------------------------------------------------------ *
 * Scroll container — live scrolling with a floating glass overlay.
 * ------------------------------------------------------------------ */
const SCROLL_ROWS = [
    { color: '#E95858', label: 'Row 01' },
    { color: '#E99538', label: 'Row 02' },
    { color: '#3DAB80', label: 'Row 03' },
    { color: '#319BB7', label: 'Row 04' },
    { color: '#526DD1', label: 'Row 05' },
    { color: '#9162C9', label: 'Row 06' },
] as const;

export function ScrollContainerReferenceStage({ dark, chrome }: ReferenceStageProps) {
    const theme = useTheme();
    return (
        <View style={{ width: '94%', maxWidth: 360, height: 520, borderRadius: 26, overflow: 'hidden' }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 12, gap: 10 }}>
                {SCROLL_ROWS.map((row) => (
                    <View key={row.label} style={{ height: 118, borderRadius: 18, backgroundColor: row.color, padding: 14, justifyContent: 'space-between' }}>
                        <Text type="headline1" weight="medium" color="#FFFFFF">{row.label}</Text>
                        <View style={{ flexDirection: 'row', gap: 2 }}>
                            {Array.from({ length: 18 }, (_, index) => (
                                <View key={index} style={{ flex: 1, height: 22, backgroundColor: index % 2 ? '#FFFFFF' : '#102030' }} />
                            ))}
                        </View>
                    </View>
                ))}
            </ScrollView>
            <View pointerEvents="none" style={{ position: 'absolute', left: 10, right: 10, bottom: 12 }}>
                <View style={{ height: 62 }}>
                    <GlassTabBar
                        items={[{ label: '滚动' }, { label: '玻璃' }]}
                        selected={0}
                        bottomInset={0}
                        presentation="inline"
                        width="100%"
                        height={62}
                        shellRadius={31}
                        shellBackgroundColor={theme.colors.surfaceContainerHigh}
                        onSelect={() => undefined}
                        renderIcon={(_, index, active) => (
                            <Icon
                                name={index === 0 ? 'format-list-bulleted' : 'square-opacity'}
                                size={22}
                                color={active ? theme.colors.primary : theme.colors.onSurfaceContainer}
                            />
                        )}
                    />
                </View>
            </View>
            {chrome ? <StageStateLabel value={`scroll-container · ${dark ? 'dark' : 'light'} · scroll the list`} /> : null}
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

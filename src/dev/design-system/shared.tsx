import React from 'react';
import type { ReactNode } from 'react';
import { ImageBackground, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/src/ui/theme';
import { Text } from '@/src/ui/primitives';

/**
 * Shared preview scaffolding for the Liquid Glass design-system pages.
 *
 * Everything here is presentation chrome for the developer preview. The
 * component under test is always the real product component rendered by its
 * ordinary production code path; the stage only positions it over a fixed,
 * reproducible backdrop and exposes deterministic controls.
 */

export type PreviewBackground = 'fixture' | 'split' | 'solid';

export type ReferenceKey =
    | 'gallery'
    | 'button'
    | 'toggle'
    | 'slider'
    | 'bottom-tabs'
    | 'dialog'
    | 'control-center'
    | 'magnifier'
    | 'progressive-blur'
    | 'text-glass'
    | 'adaptive-luminance'
    | 'playground'
    | 'scroll-container';

export const REFERENCE_KEYS: Exclude<ReferenceKey, 'gallery'>[] = [
    'button',
    'toggle',
    'slider',
    'bottom-tabs',
    'dialog',
    'control-center',
    'magnifier',
    'progressive-blur',
    'text-glass',
    'adaptive-luminance',
    'playground',
    'scroll-container',
];

export const REFERENCE_LABELS: Record<ReferenceKey, string> = {
    gallery: '完整组件画廊',
    button: 'Button',
    toggle: 'Toggle',
    slider: 'Slider',
    'bottom-tabs': 'Bottom Tabs',
    dialog: 'Dialog',
    'control-center': 'Control Center',
    magnifier: 'Magnifier',
    'progressive-blur': 'Progressive Blur',
    'text-glass': 'Text Glass',
    'adaptive-luminance': 'Adaptive Luminance',
    playground: 'Glass Playground',
    'scroll-container': 'Scroll Container',
};

export function parseReferenceKey(value: string | string[] | undefined): ReferenceKey {
    const raw = Array.isArray(value) ? value[0] : value;
    if (!raw) return 'gallery';
    return (REFERENCE_KEYS as string[]).includes(raw) ? (raw as ReferenceKey) : 'gallery';
}

export function parseBackground(value: string | string[] | undefined): PreviewBackground {
    const raw = Array.isArray(value) ? value[0] : value;
    return raw === 'split' || raw === 'solid' ? raw : 'fixture';
}

export function nextBackground(background: PreviewBackground): PreviewBackground {
    return background === 'fixture' ? 'split' : background === 'split' ? 'solid' : 'fixture';
}

export const BACKGROUND_LABELS: Record<PreviewBackground, string> = {
    fixture: '固定测试图',
    split: '分割色块',
    solid: '纯色',
};

/**
 * Fixed test scene shared by both providers (the sampled node) and the visible
 * route. The fixture is the same immutable raster used by the native optical
 * matrix; split and solid scenes make refraction/luminance behaviour obvious.
 */
export function ReferenceBackdrop({ background, dark, blurRadius }: { background: PreviewBackground; dark: boolean; blurRadius?: number }) {
    const { width } = useWindowDimensions();
    if (background === 'split') {
        const bands = ['#F4F6FA', '#0B0F14', '#E23A3A', '#1E5BFF', '#23A35A', '#F2C230'];
        return (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdropRoot]}>
                <View style={{ flex: 1 }}>
                    {bands.map((color, index) => (
                        <View key={color} style={{ flex: 1, backgroundColor: color, justifyContent: 'center' }}>
                            <View style={{ flexDirection: 'row', height: '34%' }}>
                                {Array.from({ length: 10 }, (_, cell) => (
                                    <View
                                        key={cell}
                                        style={{
                                            flex: 1,
                                            backgroundColor: cell % 2 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.85)',
                                        }}
                                    />
                                ))}
                            </View>
                        </View>
                    ))}
                </View>
                <View style={[styles.stripeColumn, { left: width * 0.18 }]} />
                <View style={[styles.stripeColumn, { left: width * 0.52, backgroundColor: '#F2C230' }]} />
                <View style={[styles.stripeColumn, { left: width * 0.8, backgroundColor: '#E23A3A' }]} />
            </View>
        );
    }
    if (background === 'solid') {
        return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: dark ? '#12161D' : '#E7EEF7' }]} />;
    }
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <ImageBackground
                source={require('../../../assets/images/liquid-glass-reference-fixture.png')}
                resizeMode="cover"
                blurRadius={blurRadius}
                imageStyle={{ width: '100%', height: '100%' }}
                style={{ width: '100%', height: '100%' }}
            />
        </View>
    );
}

export function StageChip({
    label,
    selected = false,
    onPress,
    tone = 'dark',
}: {
    label: string;
    selected?: boolean;
    onPress?: () => void;
    tone?: 'dark' | 'light';
}) {
    const theme = useTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            disabled={!onPress}
            onPress={onPress}
            style={({ pressed }) => ({
                minHeight: 34,
                justifyContent: 'center',
                paddingHorizontal: 11,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: selected ? theme.colors.primary : tone === 'dark' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.2)',
                backgroundColor: selected
                    ? theme.colors.primary
                    : pressed
                        ? 'rgba(127,140,160,0.4)'
                        : tone === 'dark'
                            ? 'rgba(10,15,24,0.5)'
                            : 'rgba(255,255,255,0.7)',
            })}
        >
            <Text
                size={12}
                weight="medium"
                color={selected ? theme.colors.onPrimary : tone === 'dark' ? '#FFFFFF' : '#101820'}
            >
                {label}
            </Text>
        </Pressable>
    );
}

export function StageToolbar({
    title,
    subtitle,
    onBack,
    dark,
    onDarkChange,
    background,
    onCycleBackground,
    offsetY,
    onOffsetY,
    children,
}: {
    title: string;
    subtitle?: string;
    onBack: () => void;
    dark: boolean;
    onDarkChange: (dark: boolean) => void;
    background: PreviewBackground;
    onCycleBackground: () => void;
    offsetY: number;
    onOffsetY: (offset: number) => void;
    children?: ReactNode;
}) {
    const insets = useSafeAreaInsets();
    return (
        <View pointerEvents="box-none" style={[styles.toolbar, { paddingTop: insets.top + 6 }]}>
            <View style={styles.toolbarRow}>
                <StageChip label="← 组件库" onPress={onBack} />
                <StageChip label="Light" selected={!dark} onPress={() => onDarkChange(false)} />
                <StageChip label="Dark" selected={dark} onPress={() => onDarkChange(true)} />
                <StageChip label={BACKGROUND_LABELS[background]} onPress={onCycleBackground} />
                <StageChip label="Y −" onPress={() => onOffsetY(offsetY - 8)} />
                <StageChip label="Y +" onPress={() => onOffsetY(offsetY + 8)} />
                {children}
            </View>
            <View style={styles.toolbarTitleRow}>
                <Text size={12} weight="medium" color="#FFFFFF">{title}</Text>
                {subtitle ? <Text size={11} color="rgba(255,255,255,0.72)">{subtitle}</Text> : null}
                <Text size={11} color="rgba(255,255,255,0.72)">offset {offsetY} dp</Text>
            </View>
        </View>
    );
}

export function StageViewport({
    toolbar,
    background,
    dark,
    offsetY,
    backgroundBlur,
    children,
}: {
    toolbar?: ReactNode;
    background: PreviewBackground;
    dark: boolean;
    offsetY: number;
    /** Reference routes that blur the wallpaper itself (Control Center: 4dp). */
    backgroundBlur?: number;
    children: ReactNode;
}) {
    return (
        <View style={{ flex: 1 }}>
            <ReferenceBackdrop background={background} dark={dark} blurRadius={backgroundBlur} />
            <View pointerEvents="box-none" style={styles.stage}>
                <View style={{ transform: [{ translateY: offsetY }], width: '100%', alignItems: 'center' }}>
                    {children}
                </View>
            </View>
            {toolbar ? <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{toolbar}</View> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    backdropRoot: {
        overflow: 'hidden',
    },
    stripeColumn: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        width: 24,
        backgroundColor: '#F4F6FA',
    },
    toolbar: {
        paddingHorizontal: 12,
        paddingBottom: 6,
        gap: 5,
        backgroundColor: 'rgba(8,12,20,0.34)',
    },
    toolbarRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
    },
    toolbarTitleRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 2,
    },
    stage: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    extras: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 24,
        alignItems: 'center',
        gap: 10,
    },
});

/** Shared stage state label used by automation to confirm the active scene. */
export function StageStateLabel({ value }: { value: string }) {
    return (
        <Text
            testID="design-system-stage-state"
            size={11}
            color="rgba(255,255,255,0.82)"
            style={{ textAlign: 'center', marginTop: 8 }}
        >
            {value}
        </Text>
    );
}

/**
 * Developer controls for a single reference stage. They are rendered outside
 * the centered parity block so hiding chrome (chrome=0) yields exactly the
 * same geometry as the pinned catalog page.
 */
export function StageExtras({ children }: { children: ReactNode }) {
    return (
        <View pointerEvents="box-none" style={styles.extras}>
            {children}
        </View>
    );
}

import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    BottomSheet,
    Button,
    Card,
    Checkbox,
    Dialog,
    GlassButton,
    Icon,
    ListRow,
    NavigationBar,
    PreferenceGroup,
    SearchBar,
    SegmentedControl,
    Slider,
    Snackbar,
    Switch,
} from '@/src/ui';
import { Text } from '@/src/ui/primitives';
import { useTheme } from '@/src/ui/theme';
import { GlassTabBar } from '@newhu/react-native-liquid-glass';
import type { GlassQuality } from '@newhu/react-native-liquid-glass';
import {
    BACKGROUND_LABELS,
    REFERENCE_KEYS,
    REFERENCE_LABELS,
    StageChip,
    type PreviewBackground,
    type ReferenceKey,
} from './shared';

export interface GalleryProps {
    dark: boolean;
    onDarkChange: (dark: boolean) => void;
    background: PreviewBackground;
    onCycleBackground: () => void;
    quality: GlassQuality;
    onQualityChange: (quality: GlassQuality) => void;
    reducedMotion: boolean;
    onReducedMotionChange: (reduced: boolean) => void;
    onOpenReference: (key: ReferenceKey) => void;
    /** Open the dialog on mount (QA capture affordance: `?dialog=1`). */
    initialDialogOpen?: boolean;
}

function Section({ title, summary, children }: { title: string; summary?: string; children: React.ReactNode }) {
    return (
        <View style={{ marginBottom: 22 }}>
            <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
                {/* Always light: every gallery section sits on the readability
                    scrim above the wallpaper, in both themes. */}
                <Text type="title4" weight="medium" color="#FFFFFF">{title}</Text>
                {summary ? <Text type="footnote2" color="rgba(255,255,255,0.76)">{summary}</Text> : null}
            </View>
            {children}
        </View>
    );
}

function ReferenceLinks({ onOpenReference }: { onOpenReference: (key: ReferenceKey) => void }) {
    return (
        <View style={{ paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {REFERENCE_KEYS.map((key) => (
                <StageChip key={key} label={REFERENCE_LABELS[key]} onPress={() => onOpenReference(key)} />
            ))}
        </View>
    );
}

export function DesignSystemGallery({
    dark,
    onDarkChange,
    background,
    onCycleBackground,
    quality,
    onQualityChange,
    reducedMotion,
    onReducedMotionChange,
    onOpenReference,
    initialDialogOpen = false,
}: GalleryProps) {
    const theme = useTheme();
    const insets = useSafeAreaInsets();
    const [switchOn, setSwitchOn] = useState(true);
    const [checkboxOn, setCheckboxOn] = useState(true);
    const [seg, setSeg] = useState(1);
    const [sliderValue, setSliderValue] = useState(40);
    const [searchValue, setSearchValue] = useState('');
    const [searchExpanded, setSearchExpanded] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(initialDialogOpen);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [snackVisible, setSnackVisible] = useState(false);
    const [navIndex, setNavIndex] = useState(0);

    return (
        <View style={{ flex: 1 }}>
            {/* Readability scrim. The gallery chrome used to sit straight on the
                wallpaper, so the section copy was unreadable over the bright
                fixture. The pinned catalog page keeps its own page background
                solid for exactly this reason; the per-component reference
                stages stay untouched so their pixel comparisons are unaffected. */}
            <View
                pointerEvents="none"
                style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: dark ? 'rgba(6,9,14,0.82)' : 'rgba(10,15,24,0.62)',
                }}
            />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 48 + insets.bottom }}
            >
                <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
                    <Text type="title2" weight="bold" color="#FFFFFF">Liquid Glass Design System</Text>
                    <Text type="footnote1" color="rgba(255,255,255,0.82)">
                        真实组件 · 固定测试背景 · 上游 {`0b90f9f`} 对照
                    </Text>
                </View>

                <Section title="预览环境" summary="Light / Dark、固定背景、质量与动效开关同时作用于画廊和单组件参考页。">
                    <View style={{ paddingHorizontal: 16, gap: 8 }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                            <StageChip label="Light" selected={!dark} onPress={() => onDarkChange(false)} />
                            <StageChip label="Dark" selected={dark} onPress={() => onDarkChange(true)} />
                            <StageChip label={BACKGROUND_LABELS[background]} onPress={onCycleBackground} />
                            <StageChip
                                label={reducedMotion ? 'Reduce Motion On' : 'Reduce Motion Off'}
                                selected={reducedMotion}
                                onPress={() => onReducedMotionChange(!reducedMotion)}
                            />
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                            {(['balanced', 'high', 'fallback'] as const).map((mode) => (
                                <StageChip key={mode} label={mode} selected={quality === mode} onPress={() => onQualityChange(mode)} />
                            ))}
                        </View>
                        <Text type="footnote2" color={theme.colors.onSurfaceVariantSummary}>
                            {dark ? 'Dark' : 'Light'} · {quality} · {BACKGROUND_LABELS[background]} · Reduce Motion {reducedMotion ? 'On' : 'Off'}
                        </Text>
                    </View>
                </Section>

                <Section title="单组件参考对照" summary="每个入口使用与画廊完全相同的组件和渲染代码，可固定背景、切换主题、平移组件并实际操作。">
                    <ReferenceLinks onOpenReference={onOpenReference} />
                </Section>

                <Section title="Glass Button" summary="transparent / surface / tinted blue / tinted orange · 48dp capsule">
                    <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 16 }}>
                        <GlassButton appearance="transparent" size="large" onPress={() => {}}>Transparent Liquid Button</GlassButton>
                        <GlassButton appearance="surface" size="large" onPress={() => {}}>Surface Liquid Button</GlassButton>
                        <GlassButton appearance="tinted" tintColor="#0088FF" size="large" onPress={() => {}}>Tinted Liquid Button</GlassButton>
                        <GlassButton appearance="tinted" tintColor="#FF8D28" size="large" onPress={() => {}}>Tinted Liquid Button</GlassButton>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                            <GlassButton appearance="surface" size="small">S</GlassButton>
                            <GlassButton appearance="surface" size="medium">M</GlassButton>
                            <GlassButton appearance="surface" size="large">L</GlassButton>
                            <GlassButton appearance="surface" size="medium" disabled>Disabled</GlassButton>
                        </View>
                    </View>
                </Section>

                <Section title="Toggle" summary="64×28 track · 40×24 glass knob · wallpaper 与白色卡片两种 CombinedBackdrop">
                    <View style={{ alignItems: 'center', gap: 14 }}>
                        <Switch value={switchOn} onValueChange={setSwitchOn} />
                        <View style={{ padding: 16, borderRadius: 28, backgroundColor: dark ? '#121212' : '#FFFFFF' }}>
                            <View style={{ paddingHorizontal: 24 }}>
                                <Switch value={switchOn} onValueChange={setSwitchOn} referenceBackdropColor={dark ? '#121212' : '#FFFFFF'} />
                            </View>
                        </View>
                        <Text type="footnote2" color="#FFFFFF">value {switchOn ? 'on' : 'off'} · press / drag the knob</Text>
                    </View>
                </Section>

                <Section title="Slider" summary="独立轨道与玻璃滑块 · 拖动、回弹与 key point">
                    <View style={{ paddingHorizontal: 16, gap: 12 }}>
                        <Slider
                            value={sliderValue}
                            minimumValue={0}
                            maximumValue={100}
                            step={5}
                            showKeyPoints
                            onValueChange={setSliderValue}
                            accessibilityLabel="展示用滑块"
                        />
                        <Text type="footnote2" color="#FFFFFF">当前值 {sliderValue}</Text>
                    </View>
                </Section>

                <Section title="Bottom Tabs" summary="外层壳、内层玻璃背景板、选中透镜与标签内容">
                    <View style={{ paddingHorizontal: 16 }}>
                        <View style={{ height: 170, borderRadius: 24, overflow: 'hidden', backgroundColor: theme.colors.surfaceContainerHighest }}>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'stretch' }}>
                                {['#D44D4D', '#E3A433', '#3A9D79', '#426CCB', '#995FBA'].map((color) => (
                                    <View key={color} style={{ width: 84, backgroundColor: color }} />
                                ))}
                            </ScrollView>
                            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 12 }}>
                                <GlassTabBar
                                    items={[{ label: '首页' }, { label: '我的' }]}
                                    selected={navIndex}
                                    bottomInset={0}
                                    presentation="inline"
                                    width="100%"
                                    height={66}
                                    shellRadius={33}
                                    shellBackgroundColor={theme.colors.surfaceContainerHigh}
                                    onSelect={setNavIndex}
                                    renderIcon={(_, index, selected) => (
                                        <Icon
                                            name={index === 0 ? 'home' : 'account'}
                                            size={24}
                                            color={selected ? theme.colors.primary : theme.colors.onSurfaceContainer}
                                        />
                                    )}
                                />
                            </View>
                        </View>
                    </View>
                </Section>

                <Section title="基础组件" summary="Design System 的普通控件在同一固定背景下回归。">
                    <View style={{ paddingHorizontal: 16, gap: 12 }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                            <Button type="primary" onPress={() => {}}>主要按钮</Button>
                            <Button onPress={() => {}}>默认按钮</Button>
                            <Button type="primary" disabled onPress={() => {}}>禁用</Button>
                        </View>
                        <Card feedback="sink" onPress={() => {}}>
                            <View style={{ padding: 16 }}>
                                <Text type="headline1" weight="medium" color={theme.colors.onSurfaceContainer}>sink 卡片</Text>
                                <Text type="body2" color={theme.colors.onSurfaceContainerVariant}>按下缩放 · folmeSpring</Text>
                            </View>
                        </Card>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                            <Switch value={switchOn} onValueChange={setSwitchOn} />
                            <Checkbox value={checkboxOn} onValueChange={setCheckboxOn} accessibilityLabel="启用复选框" />
                        </View>
                        <SearchBar
                            value={searchValue}
                            onChangeText={setSearchValue}
                            expanded={searchExpanded}
                            onExpandedChange={setSearchExpanded}
                            onSearch={() => {}}
                            label="搜索"
                            cancelText="取消"
                        />
                        <SegmentedControl tabs={['推荐', '关注', '热榜']} selected={seg} onSelect={setSeg} />
                        <PreferenceGroup title="偏好项" style={{ marginHorizontal: 0, marginTop: 0 }}>
                            <ListRow title="开启某项" summary="带 Switch 的行" trailing={<Switch value={switchOn} interactive={false} />} onPress={() => setSwitchOn(!switchOn)} />
                            <ListRow title="普通行" summary="summary 说明文字" onPress={() => {}} />
                        </PreferenceGroup>
                        <View style={{ backgroundColor: theme.colors.surfaceContainer, borderRadius: theme.radius.component, overflow: 'hidden' }}>
                            <NavigationBar
                                items={[{ label: '首页' }, { label: '消息' }, { label: '我的' }]}
                                selected={navIndex}
                                onSelect={setNavIndex}
                                renderIcon={(item, _index, selected) => (
                                    <Text size={20} color={selected ? theme.colors.onSurfaceContainer : theme.colors.onSurfaceContainerVariant}>
                                        {item.label === '首页' ? '⌂' : item.label === '消息' ? '✉' : '👤'}
                                    </Text>
                                )}
                            />
                        </View>
                    </View>
                </Section>

                <Section title="Overlays" summary="Dialog / BottomSheet / Snackbar 共用真实玻璃弹层。">
                    <View style={{ paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                        <Button type="primary" onPress={() => setDialogOpen(true)}>Dialog</Button>
                        <Button onPress={() => setSheetOpen(true)}>BottomSheet</Button>
                        <Button onPress={() => setSnackVisible(true)}>Snackbar</Button>
                    </View>
                </Section>

                <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
                    <Text type="footnote2" color="rgba(255,255,255,0.65)">
                        Reference: martin65536/liquid-glass-webgl @ 0b90f9f · preview route /dev/design-system
                    </Text>
                </View>
            </ScrollView>

            <Dialog
                visible={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title="检查更新"
                summary="summary 说明文字"
            >
                <View style={{ gap: 12, alignItems: 'stretch' }}>
                    <Text type="body2" color={theme.colors.onSurfaceSecondary}>对话框内容区。大屏居中缩放进场，小屏置底上滑进场。</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                        <Button onPress={() => setDialogOpen(false)}>取消</Button>
                        <Button type="primary" onPress={() => setDialogOpen(false)}>确定</Button>
                    </View>
                </View>
            </Dialog>

            <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="底部弹层">
                <View style={{ gap: 8, paddingBottom: 24 }}>
                    <ListRow title="分享" onPress={() => setSheetOpen(false)} />
                    <ListRow title="收藏" onPress={() => setSheetOpen(false)} />
                    <ListRow title="举报" onPress={() => setSheetOpen(false)} />
                </View>
            </BottomSheet>

            <Snackbar
                visible={snackVisible}
                message="Snackbar 消息，最多两行。"
                actionLabel="操作"
                withDismissAction
                onAction={() => setSnackVisible(false)}
                onDismiss={() => setSnackVisible(false)}
            />
        </View>
    );
}

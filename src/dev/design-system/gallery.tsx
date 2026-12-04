import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import {
    BottomSheet, Button, Card, Checkbox, Dialog, DialogAction, Divider,
    GlassButton, GlassFab, Icon, Input, ListRow, Menu, NavigationBar,
    NumberWheel, PreferenceGroup, ProgressIndicator, ReferenceTabBar,
    SearchBar, SegmentedControl, SettingsPage, Slider, Snackbar, Switch,
    Text, Toast, useTheme,
} from '@newhu/react-native-liquid-glass';
import type { GlassQuality } from '@newhu/react-native-liquid-glass';
import {
    BACKGROUND_LABELS, REFERENCE_KEYS, REFERENCE_LABELS, StageChip,
    type PreviewBackground, type ReferenceKey,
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

// Only example state and layout belong to the app. Controls, surfaces,
// gestures and the virtualized page shell use the public library API.
function Section({ title, summary, children }: { title: string; summary?: string; children: React.ReactNode }) {
    const theme = useTheme();
    return (
        <PreferenceGroup title={title} style={{ marginHorizontal: 16, marginTop: 16 }}>
            <View style={{ padding: 16, paddingTop: 8, gap: 16 }}>
                {summary ? <Text type="footnote1" color={theme.colors.onSurfaceContainerVariant}>{summary}</Text> : null}
                {children}
            </View>
        </PreferenceGroup>
    );
}

const ROW = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 } as const;
const TAB_ICONS = ['home', 'bell-outline', 'account'] as const;

export function DesignSystemGallery({
    dark, onDarkChange, background, onCycleBackground, quality, onQualityChange,
    reducedMotion, onReducedMotionChange, onOpenReference, initialDialogOpen = false,
}: GalleryProps) {
    const theme = useTheme();
    // Section recycling must not reset a control's value.
    const [switchOn, setSwitchOn] = useState(true);
    const [checkboxOn, setCheckboxOn] = useState(true);
    const [seg, setSeg] = useState(1);
    const [sliderValue, setSliderValue] = useState(40);
    const [searchValue, setSearchValue] = useState('');
    const [searchExpanded, setSearchExpanded] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const [noteValue, setNoteValue] = useState('');
    const [wheelValue, setWheelValue] = useState(20);
    const [dialogOpen, setDialogOpen] = useState(initialDialogOpen);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [snackVisible, setSnackVisible] = useState(false);
    const [toastVisible, setToastVisible] = useState(false);
    const [tabIndex, setTabIndex] = useState(0);
    const [navIndex, setNavIndex] = useState(0);
    const [buttonTaps, setButtonTaps] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const [menuIndex, setMenuIndex] = useState(0);
    const [menuAnchor, setMenuAnchor] = useState<{ x: number; y: number; width: number; height: number }>();
    const menuTrigger = useRef<View>(null);
    const menuLabels = ['默认排序', '最新发布', '最多收藏'];
    const onButtonPress = () => setButtonTaps(value => value + 1);
    const renderNavIcon = (index: number, selected: boolean) => (
        <Icon name={TAB_ICONS[index]} size={24} color={selected ? '#0088FF' : theme.colors.onGlass} />
    );

    return (
        <SettingsPage
            title="设计系统预览"
            back={() => router.back()}
            testID="design-system-gallery"
            keyboardShouldPersistTaps="handled"
            sections={[
                { key: 'environment', node: (
                    <Section title="Liquid Glass 组件库" summary="与独立组件库共用控件、材质和动效。长按或拖动控件可以体验透镜变化。">
                        <SegmentedControl tabs={['浅色', '深色']} selected={dark ? 1 : 0} onSelect={index => onDarkChange(index === 1)} />
                        <View style={ROW}>
                            <StageChip label={BACKGROUND_LABELS[background]} onPress={onCycleBackground} />
                            {(['balanced', 'high', 'fallback'] as const).map(mode => (
                                <StageChip key={mode} label={mode} selected={quality === mode} onPress={() => onQualityChange(mode)} />
                            ))}
                        </View>
                        <ListRow title="减少动态效果" summary="仅作用于当前预览" trailing={
                            <Switch value={reducedMotion} onValueChange={onReducedMotionChange} accessibilityLabel="减少动态效果" />
                        } />
                    </Section>
                ) },
                { key: 'buttons', node: (
                    <Section title="按钮与悬浮按钮" summary="透明、表面和着色胶囊；长按、拖拽及回弹均使用库内交互。">
                        <View style={{ alignItems: 'center', gap: 14 }}>
                            <GlassButton appearance="transparent" size="large" onPress={onButtonPress}>透明玻璃按钮</GlassButton>
                            <GlassButton appearance="surface" size="large" onPress={onButtonPress}>表面玻璃按钮</GlassButton>
                            <View style={ROW}>
                                <GlassButton appearance="tinted" tintColor="#0088FF" onPress={onButtonPress}>蓝色</GlassButton>
                                <GlassButton appearance="tinted" tintColor="#FF8D28" onPress={onButtonPress}>橙色</GlassButton>
                            </View>
                            <View style={ROW}>
                                <GlassButton appearance="surface" size="small" onPress={onButtonPress}>S</GlassButton>
                                <GlassButton appearance="surface" size="medium" onPress={onButtonPress}>M</GlassButton>
                                <GlassButton appearance="surface" size="large" onPress={onButtonPress}>L</GlassButton>
                                <GlassButton appearance="surface" disabled>禁用</GlassButton>
                            </View>
                        </View>
                        <Divider />
                        <View style={ROW}>
                            <Button type="primary" onPress={onButtonPress}>主要按钮</Button>
                            <Button onPress={onButtonPress}>默认按钮</Button>
                            <Button disabled>禁用</Button>
                            <GlassFab accessibilityLabel="添加示例" onPress={onButtonPress} primary>
                                {color => <Icon name="plus" color={color} />}
                            </GlassFab>
                        </View>
                        <Text type="footnote1">已点击 {buttonTaps} 次</Text>
                    </Section>
                ) },
                { key: 'selection', node: (
                    <Section title="开关与选择" summary="开关保留长按滑动；列表行不抢占开关手势。">
                        <ListRow title="启用示例" summary={switchOn ? '已开启' : '已关闭'} trailing={
                            <Switch value={switchOn} onValueChange={setSwitchOn} accessibilityLabel="启用示例" />
                        } />
                        <View style={ROW}>
                            <Checkbox value={checkboxOn} onValueChange={setCheckboxOn} accessibilityLabel="启用复选框" />
                            <Text>复选框：{checkboxOn ? '已选中' : '未选中'}</Text>
                            <Switch value={false} disabled accessibilityLabel="禁用开关" />
                        </View>
                        <SegmentedControl tabs={['推荐', '关注', '热榜']} selected={seg} onSelect={setSeg} />
                    </Section>
                ) },
                { key: 'slider', node: (
                    <Section title="滑块与进度" summary="拖动玻璃滑块，下方进度跟随数值更新。">
                        <Slider value={sliderValue} minimumValue={0} maximumValue={100} step={5} showKeyPoints
                            onValueChange={setSliderValue} accessibilityLabel="展示用滑块" />
                        <ProgressIndicator progress={sliderValue / 100} />
                        <Text type="footnote1">当前值 {sliderValue}%</Text>
                    </Section>
                ) },
                { key: 'navigation', node: (
                    <Section title="底部标签栏" summary="与应用浮动底栏共用参考透镜。点击或长按横向拖动，检查两端的放大与蓝色选中态。">
                        <ReferenceTabBar items={[{ label: '首页' }, { label: '我的' }]} selected={tabIndex}
                            onSelect={setTabIndex} accessibilityLabel="双标签栏预览"
                            renderIcon={(index, selected) => renderNavIcon(index === 0 ? 0 : 2, selected)} />
                        <Text type="footnote1">双标签栏：{tabIndex === 0 ? '首页' : '我的'}</Text>
                        <NavigationBar items={[{ label: '首页' }, { label: '消息' }, { label: '我的' }]}
                            selected={navIndex} onSelect={setNavIndex}
                            renderIcon={(_item, index, selected) => renderNavIcon(index, selected)} />
                    </Section>
                ) },
                { key: 'input', node: (
                    <Section title="输入与搜索" summary="浮动标签、焦点边框和展开搜索都来自组件库。示例文本只保存在本页。">
                        <Input label="项目名称" value={inputValue} onChangeText={setInputValue} />
                        <Input label="备注" value={noteValue} onChangeText={setNoteValue} singleLine={false} />
                        <Input label="只读示例" value="Liquid Glass" readonly />
                        <SearchBar value={searchValue} onChangeText={setSearchValue} expanded={searchExpanded}
                            onExpandedChange={setSearchExpanded} onSearch={() => setToastVisible(true)} label="搜索组件" cancelText="取消" />
                    </Section>
                ) },
                { key: 'content', node: (
                    <Section title="卡片与列表" summary="可交互卡片保留按压反馈；普通列表行使用库内布局。">
                        <Card feedback="sink" onPress={onButtonPress}>
                            <View style={{ padding: 16, gap: 8 }}>
                                <Text type="headline1" weight="medium">玻璃卡片</Text>
                                <Text type="body2">按压体验缩放与回弹 · 已点击 {buttonTaps} 次</Text>
                            </View>
                        </Card>
                        <ListRow title="普通列表行" summary="标题、说明和图标" icon={<Icon name="palette-outline" />} />
                        <Divider />
                        <View ref={menuTrigger} collapsable={false}>
                            <Button onPress={() => menuTrigger.current?.measureInWindow((x, y, width, height) => {
                                setMenuAnchor({ x, y, width, height });
                                setMenuOpen(true);
                            })}>{`排序菜单：${menuLabels[menuIndex]}`}</Button>
                        </View>
                    </Section>
                ) },
                { key: 'wheel', node: (
                    <Section title="数字滚轮" summary="拖动、惯性滚动与中间玻璃选中透镜。">
                        <NumberWheel value={wheelValue} min={0} max={60} onChange={setWheelValue} accessibilityLabel="分钟数" />
                        <Text type="footnote1">已选择 {wheelValue} 分钟</Text>
                    </Section>
                ) },
                { key: 'overlays', node: (
                    <Section title="对话框与提示" summary="对话框操作使用 DialogAction，底部短提示使用正式 Toast 组件。">
                        <View style={ROW}>
                            <Button type="primary" onPress={() => setDialogOpen(true)}>Dialog</Button>
                            <Button onPress={() => setSheetOpen(true)}>BottomSheet</Button>
                            <Button onPress={() => setToastVisible(true)}>Toast</Button>
                            <Button onPress={() => setSnackVisible(true)}>Snackbar</Button>
                        </View>
                    </Section>
                ) },
                { key: 'reference', node: (
                    <Section title="光学参考舞台" summary="固定背景与几何基准，用于单组件截图对照。">
                        <View style={ROW}>
                            {REFERENCE_KEYS.map(key => (
                                <StageChip key={key} label={REFERENCE_LABELS[key]} onPress={() => onOpenReference(key)} />
                            ))}
                        </View>
                    </Section>
                ) },
            ]}
            footer={<Text type="footnote2" style={{ padding: 24, textAlign: 'center' }}>
                @newhu/react-native-liquid-glass · 公共组件预览
            </Text>}
            overlays={<>
                <Dialog visible={dialogOpen} onClose={() => setDialogOpen(false)} title="组件库对话框"
                    summary="长按并拖动下方操作，体验与独立示例一致的放大和回弹。">
                    <View style={{ flexDirection: 'row', gap: 16 }}>
                        <DialogAction style={{ flex: 1 }} onPress={() => setDialogOpen(false)}>取消</DialogAction>
                        <DialogAction type="primary" style={{ flex: 1 }} onPress={() => { setDialogOpen(false); setToastVisible(true); }}>确定</DialogAction>
                    </View>
                </Dialog>
                <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="底部弹层">
                    <ListRow title="分享示例" icon={<Icon name="share-variant" />} onPress={() => setSheetOpen(false)} />
                    <ListRow title="收藏示例" icon={<Icon name="bookmark-outline" />} onPress={() => setSheetOpen(false)} />
                    <Button onPress={() => setSheetOpen(false)}>取消</Button>
                </BottomSheet>
                <Menu visible={menuOpen} onClose={() => setMenuOpen(false)} anchor={menuAnchor} selectedIndex={menuIndex}
                    items={menuLabels.map((label, index) => ({ label, onPress: () => { setMenuIndex(index); setMenuOpen(false); } }))} />
                <Toast visible={toastVisible} message="组件库 Toast 展示成功" tone="success" withDismissAction
                    actionLabel="完成" onAction={() => setToastVisible(false)} onDismiss={() => setToastVisible(false)} />
                <Snackbar visible={snackVisible} message="组件库 Snackbar 消息" actionLabel="完成" withDismissAction
                    onAction={() => setSnackVisible(false)} onDismiss={() => setSnackVisible(false)} />
            </>}
        />
    );
}

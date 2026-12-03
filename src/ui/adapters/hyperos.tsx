import React, { useMemo } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import * as HyperUI from 'react-native-hyper-ui';
import { ThemeBackdrop } from '@/src/components/background/ThemeBackdrop';
import type { SharedValue } from 'react-native-reanimated';
import type {
    AppButtonProps,
    AppCardProps,
    AppCheckboxProps,
    AppComponentSet,
    AppDividerProps,
    AppIconProps,
    AppInputProps,
    AppListRowProps,
    AppMaterialScopeProps,
    AppOverlayProps,
    AppPreviewKit,
    AppPreviewPanelProps,
    AppPreviewScopeProps,
    AppWidgetSet,
    AppMenuProps,
    AppNavigationBarProps,
    AppFeedPageProps,
    AppPageContentProps,
    AppPageFlashListProps,
    AppPageFlatListProps,
    AppPageScaffoldProps,
    AppPageScrollViewProps,
    AppSettingsPageProps,
    AppSettingsSectionProps,
    AppStaticSettingsPageProps,
    AppPressableProps,
    AppSearchBarProps,
    AppSegmentedControlProps,
    AppSliderProps,
    AppSnackbarProps,
    AppToastProps,
    AppSwitchProps,
    AppTextProps,
    AppTheme,
    AppThemeColors,
    AppThemeLayout,
    AppThemeMetrics,
    AppThemeRadius,
    AppThemeSpacing,
    AppThemeName,
    AppTopAppBarProps,
    AppUIAdapter,
    AppUIProviderProps,
    AppearanceMode,
    AppBottomSheetProps,
    AppDialogProps,
} from '../types';

/**
 * HyperOS adapter.
 *
 * Maps the application contract onto `react-native-hyper-ui`. The mapping is
 * intentionally thin: the library already implements this visual language, so
 * every component here is either the library component itself or a narrow
 * wrapper that drops glass-only props the library no longer has.
 */

/** Glass-only props are not part of the HyperOS surface; drop them explicitly. */
function withoutGlassProps<T extends { glassRenderMode?: unknown; samplingSource?: unknown; opticalBackingEnabled?: unknown }>(props: T) {
    const { glassRenderMode: _glassRenderMode, samplingSource: _samplingSource, opticalBackingEnabled: _opticalBackingEnabled, ...rest } = props;
    return rest;
}

const Button = (props: AppButtonProps) => <HyperUI.Button {...props} />;
const Card = (props: AppCardProps) => (
    <HyperUI.Card
        onPress={props.onPress}
        onLongPress={props.onLongPress}
        onPressIn={props.onPressIn}
        feedback={props.feedback}
        showIndication={props.showIndication}
        holdDown={props.holdDown}
        accessibilityLabel={props.accessibilityLabel}
        contentStyle={props.contentStyle}
        style={props.style}
    >
        {props.children}
    </HyperUI.Card>
);
const Switch = (props: AppSwitchProps) => <HyperUI.Switch {...props} />;
const Checkbox = (props: AppCheckboxProps) => <HyperUI.Checkbox {...props} />;
const Slider = (props: AppSliderProps) => <HyperUI.Slider {...props} />;
const SegmentedControl = (props: AppSegmentedControlProps) => <HyperUI.SegmentedControl {...props} />;
const SearchBar = (props: AppSearchBarProps) => {
    const mapped = withoutGlassProps(props);
    return <HyperUI.SearchBar {...mapped} inputProps={props.inputProps} />;
};
const TopAppBar = (props: AppTopAppBarProps) => {
    const mapped = withoutGlassProps(props);
    return <HyperUI.TopAppBar {...mapped} scrollY={props.scrollY as SharedValue<number> | undefined} />;
};
const NavigationBar = (props: AppNavigationBarProps) => <HyperUI.NavigationBar {...props} />;
const Dialog = (props: AppDialogProps) => <HyperUI.Dialog {...props} />;
const BottomSheet = (props: AppBottomSheetProps) => <HyperUI.BottomSheet {...props} />;
const Menu = (props: AppMenuProps) => <HyperUI.Menu {...props} anchor={props.anchor ?? undefined} />;
const Snackbar = (props: AppSnackbarProps) => <HyperUI.Snackbar {...props} />;
const Toast = ({ tone: _tone, ...props }: AppToastProps) => <HyperUI.Snackbar {...props} />;
const ListRow = (props: AppListRowProps) => <HyperUI.ListRow {...props} />;
const Input = (props: AppInputProps) => <HyperUI.Input {...props} inputProps={props.inputProps} />;
const Text = (props: AppTextProps) => <HyperUI.Text {...props} />;
const Icon = (props: AppIconProps) => <HyperUI.Icon {...props} name={props.name} />;
const Divider = (props: AppDividerProps) => <HyperUI.Divider {...props} />;
const Pressable = (props: AppPressableProps) => <HyperUI.Pressable {...props} />;
const PageScaffold = (props: AppPageScaffoldProps) => (
    <HyperUI.PageScaffold
        topBar={props.topBar}
        topBarHeight={props.topBarHeight}
        searchAccessory={props.searchAccessory}
        searchAccessoryHeight={props.searchAccessoryHeight}
        searchAccessoryTopSpacing={props.searchAccessoryTopSpacing}
        searchAccessoryBottomSpacing={props.searchAccessoryBottomSpacing}
        style={props.style}
    >
        {props.children}
    </HyperUI.PageScaffold>
);

const PageScrollView = (props: AppPageScrollViewProps) => <HyperUI.PageScrollView {...props} />;
const PageFlatList = <ItemT,>(props: AppPageFlatListProps<ItemT>) => <HyperUI.PageFlatList<ItemT> {...props} />;
const PageFlashList = <ItemT,>(props: AppPageFlashListProps<ItemT>) => <HyperUI.PageFlashList<ItemT> {...props} />;
const PageContent = (props: AppPageContentProps) => <HyperUI.PageContent {...props} />;
const SettingsPage = (props: AppSettingsPageProps) => (
    <HyperUI.SettingsPage {...props} sections={props.sections} contentContainerStyle={props.contentContainerStyle} />
);
const StaticSettingsPage = (props: AppStaticSettingsPageProps) => (
    <HyperUI.StaticSettingsPage
        // Glass-only capture toggle; HyperOS has no route scene to capture.
        {...(() => {
            const { routeBackdropCaptureEnabled: _ignored, ...rest } = props;
            return rest;
        })()}
        scaffoldStyle={props.scaffoldStyle}
    />
);
const SettingsSection = (props: AppSettingsSectionProps) => <HyperUI.SettingsSection {...props} />;
const FeedPage = <ItemT,>(props: AppFeedPageProps<ItemT>) => {
    const { active: _active, ...rest } = props;
    return <HyperUI.FeedPage<ItemT> {...rest} />;
};

const components: AppComponentSet = {
    Button,
    Card,
    Switch,
    Checkbox,
    Slider,
    SegmentedControl,
    SearchBar,
    TopAppBar,
    NavigationBar,
    Dialog,
    BottomSheet,
    Menu,
    Snackbar,
    Toast,
    ListRow,
    Input,
    Text,
    Icon,
    Divider,
    Pressable,
    PageScaffold,
    PageScrollView,
    PageFlatList,
    PageFlashList,
    PageContent,
    SettingsPage,
    StaticSettingsPage,
    SettingsSection,
    FeedPage,
};

/**
 * Narrow the contract's opaque theme slot to this library's type.
 *
 * The shared contract cannot name a library type, so the slot is `unknown`. A
 * runtime shape check keeps the narrowing honest instead of asserting.
 */
function isHyperTheme(value: unknown): value is HyperUI.HyperTheme {
    if (typeof value !== 'object' || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.name === 'string' &&
        typeof candidate.dark === 'boolean' &&
        typeof candidate.colors === 'object' &&
        candidate.colors !== null
    );
}

function Provider({ mode, reducedMotion, children, libraryTheme }: AppUIProviderProps) {
    // Hand the library the theme the application already resolved.
    //
    // Passing only `mode` made `HyperUIProvider` call `resolveHyperTheme` itself,
    // which knows nothing about the chosen wallpaper: page surfaces stayed
    // opaque and covered the backdrop the app had just painted. Rebuilding the
    // same object here keeps one source of truth without naming the type in the
    // shared contract.
    const resolved = isHyperTheme(libraryTheme)
        ? libraryTheme
        : HyperUI.resolveHyperTheme(mode === 'dark');
    return (
        <HyperUI.HyperUIProvider mode={mode} reducedMotion={reducedMotion} value={resolved}>
            {children}
        </HyperUI.HyperUIProvider>
    );
}

/**
 * Semantic colours for business content.
 *
 * The HyperOS theme supplies these roles directly. `onBackdrop` falls back to
 * the normal foreground roles because HyperOS pages are opaque; it is only
 * reached when the application paints a wallpaper behind them.
 */
export function resolveTheme(name: AppThemeName, dark: boolean, hasBackdrop: boolean, blurLevel = 1): AppTheme {
    const theme = HyperUI.resolveHyperTheme(dark);
    // A user wallpaper replaces the theme's opaque surfaces with its translucent
    // backdrop palette. Resolve that first and take *every* role from it, then add
    // the application's own aliases below.
    //
    // Copying from the unadjusted theme and then overwriting four surface fields
    // left the rest of the palette describing surfaces that no longer exist — the
    // page background was translucent while `surfaceVariant`, the `onSurface*`
    // group and the disabled roles still assumed opaque backing. Those roles read
    // correctly in isolation and wrong when layered over a wallpaper.
    const presentedTheme = hasBackdrop ? HyperUI.applyBackdropPresentation(theme, true) : theme;
    const colors: AppThemeColors = {
        ...presentedTheme.colors,
        // Application-owned aliases. The palettes call this role `dividerLine`
        // and React Navigation wants `border`; both resolve to the same value.
        onBackdrop: presentedTheme.colors.onBackground,
        onBackdropSecondary: presentedTheme.colors.onBackgroundVariant,
        divider: presentedTheme.colors.dividerLine,
    };
    const metrics: AppThemeMetrics = {
        topBarCollapsedHeight: theme.components.navigationBar.topBarCollapsedHeight,
        navigationBarHeight: theme.components.navigationBar.itemHeight,
        searchBarMinHeight: theme.components.searchBar.minHeight,
        componentRadius: theme.components.card.radius,
    };
    void blurLevel;
    const spacing: AppThemeSpacing = {
        none: theme.spacing.none,
        xs: theme.spacing.xs,
        sm: theme.spacing.sm,
        md: theme.spacing.md,
        lg: theme.spacing.lg,
        xl: theme.spacing.xl,
        xxl: theme.spacing.xxl,
    };
    const radiusScale: AppThemeRadius = {
        component: theme.radius.component,
        tab: theme.radius.tab,
        tabContour: theme.radius.tabContour,
        full: theme.radius.full,
    };
    const layout: AppThemeLayout = {
        contentUnderlay: theme.presentation.topBar.contentUnderlay,
        topBarFloating: theme.presentation.topBar.mode === 'floating',
        bottomNavigationFloating: theme.presentation.bottomNavigation.floating,
        selectedTabIconColor: theme.presentation.bottomNavigation.selectedIconColor,
        bottomNavigationStyle: theme.presentation.bottomNavigation.style,
        pageBackgroundTransparent: theme.presentation.page.background === 'transparent',
    };
    // `presentedTheme` is the library object *after* the backdrop adjustment, so
    // the provider receives the same surfaces these colours came from.
    return { name, dark, colors, metrics, layout, spacing, radius: radiusScale, library: presentedTheme };
}

/**
 * Secondary widgets.
 *
 * `GlassFab`, `ReferenceSlider`, `ReferenceTabBar` and `FlightIcon` are glass
 * affordances with no HyperOS equivalent — HyperOS has its own floating action
 * button and control set. Those slots are left empty on purpose: the app-level
 * wrappers substitute the plain component for this family instead of pretending
 * an optical control is present.
 */
const widgets: AppWidgetSet = {
    PressableScale: HyperUI.PressableScale,
    PressIndication: HyperUI.PressIndication,
    PreferenceGroup: HyperUI.PreferenceGroup,
    SurfaceGroup: HyperUI.SurfaceGroup,
    ProgressIndicator: HyperUI.ProgressIndicator,
    NumberWheel: HyperUI.NumberWheel,
    usePageContentInset: HyperUI.usePageContentInset,
    useSurfaceEnvironment: HyperUI.useSurfaceEnvironment,
};

/**
 * HyperOS presents an opaque system surface, so there is nothing to record — but
 * a user wallpaper is still the application's scene and must be painted.
 *
 * There are two distinct things here and conflating them caused a regression:
 * *recording* a scene for refraction (a Liquid Glass capability) and *painting*
 * the chosen backdrop (an application concern). HyperOS has no recorder and still
 * needs the wallpaper. Paint it as a static layer beneath the route, never inside
 * a capture source.
 *
 * The scope's element structure does not depend on the theme family, so a family
 * switch cannot change the component tree above every route.
 */
function MaterialScope({ children, active = true }: AppMaterialScopeProps) {
    return (
        <View style={styles.scope}>
            {active ? (
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    <ThemeBackdrop />
                </View>
            ) : null}
            {children}
        </View>
    );
}


/**
 * Overlay layer.
 *
 * HyperOS draws its bars in normal flow, so a floating overlay has no material
 * context to hand its children — it only has to sit above the page and let
 * touches reach the controls inside it.
 */
function Overlay({ children, zIndex = 0 }: AppOverlayProps) {
    return (
        <View
            pointerEvents="box-none"
            style={[styles.overlay, { zIndex }]}
        >
            {children}
        </View>
    );
}

/**
 * Preview kit.
 *
 * HyperOS has no optical tokens, so the scope only establishes the appearance
 * and the panel is a plain filled surface. That is the family's real material
 * at thumbnail size, not an approximation of another family's glass.
 */
function PreviewScope({ children }: AppPreviewScopeProps) {
    return <>{children}</>;
}

function PreviewPanel({ variant, floating, borderRadius, borderColor, style, contentStyle, children }: AppPreviewPanelProps) {
    return (
        <View
            style={[
                styles.previewPanel,
                floating ? styles.previewFloating : null,
                variant === 'card' ? styles.previewCard : null,
                borderRadius !== undefined ? { borderRadius } : null,
                borderColor ? { borderColor, borderWidth: StyleSheet.hairlineWidth } : null,
                style,
            ]}
        >
            <View style={contentStyle}>{children}</View>
        </View>
    );
}

const preview: AppPreviewKit = {
    Scope: PreviewScope,
    Panel: PreviewPanel,
    // No optical material: the picker draws a solid thumbnail instead.
    materials: () => [],
};

const styles = StyleSheet.create({
    scope: { flex: 1 },
    overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    previewPanel: { backgroundColor: 'transparent' },
    previewFloating: { position: 'absolute', left: 0, right: 0 },
    previewCard: { marginHorizontal: 16 },
});

export const hyperosAdapter: AppUIAdapter = {
    name: 'hyperos',
    Provider,
    MaterialScope,
    resolveTheme,
    hasAmbientBackdrop: hyperosHasAmbientBackdrop,
    Overlay,
    preview,
    widgets,
    components,
    usesOpticalBackdrop: false,
    getBottomBarInset: () => 0,
};

/** Whether the library reports a live ambient scene (it does not). */
export function hyperosHasAmbientBackdrop(): boolean {
    return false;
}

/** Exposed for the theme hook: system appearance without a component tree. */
export function useSystemAppearance(): AppearanceMode {
    return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** Stable memo helper so adapters never recreate component identity per render. */
export function useStableComponents(adapter: AppUIAdapter) {
    return useMemo(() => adapter.components, [adapter]);
}

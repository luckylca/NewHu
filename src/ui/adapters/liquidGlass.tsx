import React from 'react';
import * as GlassUI from '@newhu/react-native-liquid-glass';
import { useReducedMotionPreference } from '@/src/hooks/useReducedMotionPreference';
import { useSettingStore } from '@/src/stores/useSettingStore';
import { ThemeBackdrop } from '@/src/components/background/ThemeBackdrop';
import type { SharedValue } from 'react-native-reanimated';
import type {
    AppBottomSheetProps,
    AppButtonProps,
    AppCardProps,
    AppCheckboxProps,
    AppComponentSet,
    AppDialogProps,
    AppDividerProps,
    AppIconProps,
    AppInputProps,
    AppListRowProps,
    AppMaterialScopeProps,
    AppOpticalPanelProps,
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
} from '../types';

/**
 * Liquid Glass adapter.
 *
 * Maps the application contract onto `@newhu/react-native-liquid-glass`. Glass
 * keeps the props that only it can honour — `samplingSource`, `glassRenderMode`,
 * `opticalBackingEnabled`, `routeBackdropCaptureEnabled`, `active` — because the
 * library implements them; the HyperOS adapter drops the same props instead of
 * faking them.
 */

const Button = (props: AppButtonProps) => <GlassUI.Button {...props} />;
const Card = (props: AppCardProps) => (
    <GlassUI.Card
        onPress={props.onPress}
        onLongPress={props.onLongPress}
        onPressIn={props.onPressIn}
        feedback={props.feedback}
        showIndication={props.showIndication}
        holdDown={props.holdDown}
        glassVariant={props.glassVariant}
        surfaceRole={props.surfaceRole}
        accessibilityLabel={props.accessibilityLabel}
        contentStyle={props.contentStyle}
        style={props.style}
    >
        {props.children}
    </GlassUI.Card>
);
const Switch = (props: AppSwitchProps) => <GlassUI.Switch {...props} />;
const Checkbox = (props: AppCheckboxProps) => <GlassUI.Checkbox {...props} />;
const Slider = (props: AppSliderProps) => <GlassUI.Slider {...props} />;
const SegmentedControl = (props: AppSegmentedControlProps) => <GlassUI.SegmentedControl {...props} />;
const SearchBar = (props: AppSearchBarProps) => (
    <GlassUI.SearchBar {...props} inputProps={props.inputProps} />
);
const TopAppBar = (props: AppTopAppBarProps) => (
    <GlassUI.TopAppBar {...props} scrollY={props.scrollY as SharedValue<number> | undefined} />
);
const NavigationBar = (props: AppNavigationBarProps) => <GlassUI.NavigationBar {...props} />;
const Dialog = (props: AppDialogProps) => <GlassUI.Dialog {...props} />;
const BottomSheet = (props: AppBottomSheetProps) => <GlassUI.BottomSheet {...props} />;
const Menu = (props: AppMenuProps) => <GlassUI.Menu {...props} anchor={props.anchor ?? undefined} />;
const Snackbar = (props: AppSnackbarProps) => <GlassUI.Snackbar {...props} />;
const ListRow = (props: AppListRowProps) => <GlassUI.ListRow {...props} />;
const Input = (props: AppInputProps) => <GlassUI.Input {...props} inputProps={props.inputProps} />;
const Text = (props: AppTextProps) => <GlassUI.Text {...props} />;
const Icon = (props: AppIconProps) => <GlassUI.Icon {...props} name={props.name} />;
const Divider = (props: AppDividerProps) => <GlassUI.Divider {...props} />;
const Pressable = (props: AppPressableProps) => <GlassUI.Pressable {...props} />;
const PageScaffold = (props: AppPageScaffoldProps) => (
    <GlassUI.PageScaffold
        topBar={props.topBar}
        topBarHeight={props.topBarHeight}
        searchAccessory={props.searchAccessory}
        searchAccessoryHeight={props.searchAccessoryHeight}
        searchAccessoryTopSpacing={props.searchAccessoryTopSpacing}
        searchAccessoryBottomSpacing={props.searchAccessoryBottomSpacing}
        routeBackdropCaptureEnabled={props.routeBackdropCaptureEnabled}
        active={props.active}
        style={props.style}
    >
        {props.children}
    </GlassUI.PageScaffold>
);

const PageScrollView = (props: AppPageScrollViewProps) => <GlassUI.PageScrollView {...props} />;
const PageFlatList = <ItemT,>(props: AppPageFlatListProps<ItemT>) => <GlassUI.PageFlatList<ItemT> {...props} />;
const PageFlashList = <ItemT,>(props: AppPageFlashListProps<ItemT>) => <GlassUI.PageFlashList<ItemT> {...props} />;
const PageContent = (props: AppPageContentProps) => <GlassUI.PageContent {...props} />;
const SettingsPage = (props: AppSettingsPageProps) => (
    <GlassUI.SettingsPage {...props} sections={props.sections} contentContainerStyle={props.contentContainerStyle} />
);
const StaticSettingsPage = (props: AppStaticSettingsPageProps) => (
    <GlassUI.StaticSettingsPage {...props} scaffoldStyle={props.scaffoldStyle} />
);
const SettingsSection = (props: AppSettingsSectionProps) => <GlassUI.SettingsSection {...props} />;
const FeedPage = <ItemT,>(props: AppFeedPageProps<ItemT>) => <GlassUI.FeedPage<ItemT> {...props} />;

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
 * Liquid Glass needs the material scope, not just the theme: surfaces sample a
 * scene, and the application supplies that scene at the root. The adapter owns
 * the theme + motion scope here; AppBackground mounts the material provider
 * because only the application knows the wallpaper and ambient scene.
 */
function Provider({ mode, reducedMotion, children }: AppUIProviderProps) {
    return (
        <GlassUI.LiquidGlassThemeProvider mode={mode} reducedMotion={reducedMotion}>
            {children}
        </GlassUI.LiquidGlassThemeProvider>
    );
}

export function resolveTheme(name: AppThemeName, dark: boolean, hasBackdrop: boolean): AppTheme {
    const theme = dark ? GlassUI.liquidGlassDarkTheme : GlassUI.liquidGlassLightTheme;
    const presented = GlassUI.applyBackdropPresentation(theme, hasBackdrop);
    const palette = presented.colors;
    // Glass redefines the three `onGlass*` foreground roles for its lens; every
    // other role is shared, so the palette passes through with the backdrop
    // roles added from the glass foreground set.
    const colors: AppThemeColors = {
        ...palette,
        onBackdrop: palette.onGlass,
        onBackdropSecondary: palette.onGlassSecondary,
        divider: palette.dividerLine,
    };
    const metrics: AppThemeMetrics = {
        topBarCollapsedHeight: theme.components.navigationBar.topBarCollapsedHeight,
        navigationBarHeight: theme.components.navigationBar.itemHeight,
        searchBarMinHeight: theme.components.searchBar.minHeight,
        componentRadius: theme.components.card.radius,
    };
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
        contentUnderlay: presented.presentation.topBar.contentUnderlay,
        topBarFloating: presented.presentation.topBar.mode === 'floating',
        bottomNavigationFloating: presented.presentation.bottomNavigation.floating,
        selectedTabIconColor: presented.presentation.bottomNavigation.selectedIconColor,
        bottomNavigationStyle: presented.presentation.bottomNavigation.style,
        pageBackgroundTransparent: presented.presentation.page.background === 'transparent',
    };
    return { name, dark, colors, metrics, layout, spacing, radius: radiusScale };
}

/** The theme's own optical token tree, for the material recorder. */
function useGlassTokens(): GlassUI.GlassTokens {
    return GlassUI.useLiquidGlassTheme().glass;
}

/**
 * Mount the native backdrop recorder for the whole application.
 *
 * Only Liquid Glass needs this; the scene is the wallpaper and ambient
 * backdrop the application paints, so the scope owns both the recorder and the
 * scene node. `ThemeBackdrop` is supplied by the application, which is the only
 * layer that knows which wallpaper the user picked.
 */
function MaterialScope({ children, providerId, settingsBenchCase }: AppMaterialScopeProps) {
    const tokens = useGlassTokens();
    const theme = GlassUI.useLiquidGlassTheme();
    const reducedMotion = useReducedMotionPreference();
    const wallpaperUri = useSettingStore((state) => state.wallpaperUri);
    const revision = JSON.stringify([theme.name, theme.dark, wallpaperUri]);
    return (
        <GlassUI.GlassMaterialProvider
            tokens={tokens}
            dark={theme.dark}
            reducedMotion={reducedMotion}
            providerId={providerId}
            themeBackdrop={<ThemeBackdrop simpleBackground={settingsBenchCase === 'D'} />}
            themeBackdropRevision={revision}
        >
            {children}
        </GlassUI.GlassMaterialProvider>
    );
}

const widgets: AppWidgetSet = {
    PressableScale: GlassUI.PressableScale,
    PressIndication: GlassUI.PressIndication,
    PreferenceGroup: GlassUI.PreferenceGroup,
    SurfaceGroup: GlassUI.SurfaceGroup,
    ProgressIndicator: GlassUI.ProgressIndicator,
    NumberWheel: GlassUI.NumberWheel,
    GlassFab: GlassUI.GlassFab,
    GlassTabBar: GlassUI.GlassTabBar,
    ReferenceSlider: GlassUI.ReferenceSlider,
    ReferenceTabBar: GlassUI.ReferenceTabBar,
    FlightIcon: GlassUI.FlightIcon,
    usePageContentInset: GlassUI.usePageContentInset,
    useSurfaceEnvironment: GlassUI.useSurfaceEnvironment,
};

export const liquidGlassAdapter: AppUIAdapter = {
    name: 'liquidGlass',
    Provider,
    MaterialScope,
    widgets,
    optical: {
        Panel: ({ variant, surfaceRole, positioning, sampling, style, contentStyle, children }: AppOpticalPanelProps) => (
            <GlassUI.GlassSurface
                variant={variant}
                surfaceRole={surfaceRole}
                positioning={positioning}
                sampling={sampling}
                style={style}
                contentStyle={contentStyle}
            >
                {children}
            </GlassUI.GlassSurface>
        ),
        panelRadius: GlassUI.liquidGlassLightTheme.glass.materials.preferencePanel.radius,
        tint: (dark: boolean) => (dark ? GlassUI.liquidGlassDarkTheme.glass.tint.dark : GlassUI.liquidGlassLightTheme.glass.tint.light),
    },
    components,
    usesOpticalBackdrop: true,
    getBottomBarInset: (bottomInset: number) => bottomInset + GlassUI.GLASS_TAB_BAR_CONTENT_INSET,
};

/** The glass theme declares an ambient default scene. */
export function liquidGlassHasAmbientBackdrop(): boolean {
    return GlassUI.liquidGlassWallpaperTokens.defaultBackdrop === 'ambient';
}

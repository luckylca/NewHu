import React from 'react';
import * as GlassUI from '@luckylca/react-native-liquid-glass';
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
    AppOpticalDiagnostics,
    AppOverlayProps,
    AppPreviewKit,
    AppPreviewMaterial,
    AppGlassPreviewVariant,
    AppPreviewPanelProps,
    AppPreviewScopeProps,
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
} from '../types';

/**
 * Liquid Glass adapter.
 *
 * Maps the application contract onto `@luckylca/react-native-liquid-glass`. Glass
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
const Toast = (props: AppToastProps) => <GlassUI.Toast {...props} />;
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
 * Liquid Glass needs the material scope, not just the theme: surfaces sample a
 * scene, and the application supplies that scene at the root. The adapter owns
 * the theme + motion scope here; AppBackground mounts the material provider
 * because only the application knows the wallpaper and ambient scene.
 */
/**
 * Narrow the contract's opaque theme slot to this library's type.
 *
 * The shared contract cannot name a library type, so the slot is `unknown`. A
 * runtime shape check keeps the narrowing honest instead of asserting.
 */
function isLiquidGlassTheme(value: unknown): value is GlassUI.LiquidGlassTheme {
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
    // Hand the library the theme that already accounts for the chosen backdrop.
    // Passing only `mode` let the provider resolve its own theme and discard the
    // adjustment, so the mounted theme disagreed with the painted scene.
    const resolved = isLiquidGlassTheme(libraryTheme)
        ? libraryTheme
        : (mode === 'dark' ? GlassUI.liquidGlassDarkTheme : GlassUI.liquidGlassLightTheme);
    return (
        <GlassUI.LiquidGlassThemeProvider mode={mode} reducedMotion={reducedMotion} value={resolved}>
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
    // Carry the library object the colours above were derived from, so the
    // provider does not re-resolve from `mode` and drop the backdrop adjustment.
    return { name, dark, colors, metrics, layout, spacing, radius: radiusScale, library: presented };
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
function MaterialScope({ children, providerId, settingsBenchCase, active = true }: AppMaterialScopeProps) {
    const tokens = useGlassTokens();
    const theme = GlassUI.useLiquidGlassTheme();
    const reducedMotion = useReducedMotionPreference();
    const wallpaperUri = useSettingStore((state) => state.wallpaperUri);
    const revision = JSON.stringify([theme.name, theme.dark, wallpaperUri]);
    // `active` is forwarded as a *flag*, never as a branch around `children`:
    // returning a different element type at the children position would destroy
    // the route tree on every switch, which is the defect this flag exists to fix.
    return (
        <GlassUI.GlassMaterialProvider
            tokens={tokens}
            active={active}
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
    RouteGlassCaptureScope: GlassUI.RouteGlassCaptureScope,
    ReferenceSlider: GlassUI.ReferenceSlider,
    ReferenceTabBar: GlassUI.ReferenceTabBar,
    FlightIcon: GlassUI.FlightIcon,
    usePageContentInset: GlassUI.usePageContentInset,
    useSurfaceEnvironment: GlassUI.useSurfaceEnvironment,
};

/**
 * Overlay layer.
 *
 * Wraps a floating bar in the package's own overlay scope so controls inside it
 * render with the overlay material rather than the page's. This is the
 * library capability the app would otherwise have to import directly.
 */
function Overlay({ children, zIndex }: AppOverlayProps) {
    return <GlassUI.GlassOverlay zIndex={zIndex}>{children}</GlassUI.GlassOverlay>;
}

/**
 * Preview kit.
 *
 * The theme picker must draw this family while another is mounted, so the scope
 * publishes a *supplied* token set instead of reading the live one, and each
 * panel samples a local backdrop. The materials are the family's real ones.
 */
function PreviewScope({ children, dark }: AppPreviewScopeProps) {
    return (
        <GlassUI.GlassAppearanceProvider tokens={dark ? GlassUI.liquidGlassDarkTheme.glass : GlassUI.liquidGlassLightTheme.glass} dark={dark}>
            {children}
        </GlassUI.GlassAppearanceProvider>
    );
}

function PreviewPanel({ variant, floating, borderRadius, borderColor, style, contentStyle, children }: AppPreviewPanelProps) {
    return (
        <GlassUI.GlassSurface
            variant={variant}
            positioning={floating ? 'floating' : 'inFlow'}
            sampling="local"
            style={[borderRadius !== undefined ? { borderRadius } : null, borderColor ? { borderColor } : null, style]}
            contentStyle={contentStyle}
        >
            {children}
        </GlassUI.GlassSurface>
    );
}

/**
 * Parse an sRGB colour into normalised channels.
 *
 * The native thumbnail view takes premultiplied-friendly float channels, and the
 * token table mixes `rgba()` strings with hex, so both forms are handled here
 * rather than in the page.
 */
function parseColor(value: string): number[] {
    const functional = value.match(/rgba?\(([^)]+)\)/i);
    if (functional) {
        const parts = functional[1].split(',').map((part) => Number.parseFloat(part.trim()));
        if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
            return [parts[0] / 255, parts[1] / 255, parts[2] / 255, parts[3] ?? 1];
        }
    }
    const hex = value.replace('#', '').trim();
    if (/^[0-9a-f]{3}$/i.test(hex)) {
        return [...hex].map((digit) => Number.parseInt(`${digit}${digit}`, 16) / 255).concat(1);
    }
    if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) {
        return [
            Number.parseInt(hex.slice(0, 2), 16) / 255,
            Number.parseInt(hex.slice(2, 4), 16) / 255,
            Number.parseInt(hex.slice(4, 6), 16) / 255,
            hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1,
        ];
    }
    return [1, 1, 1, 0.2];
}

/**
 * Flat material numbers for the native thumbnail renderer.
 *
 * Order: four RGBA colours (base tint, accent, highlight, inner shade), then
 * refraction, chromatic aberration, highlight alpha, noise, opacity and radius.
 * The page passes this straight through and never reads a token itself.
 */
function previewMaterials(dark: boolean, variant: AppGlassPreviewVariant): AppPreviewMaterial {
    const tokens = (dark ? GlassUI.liquidGlassDarkTheme : GlassUI.liquidGlassLightTheme).glass;
    const material = tokens.materials[variant];
    const mode = dark ? 'dark' : 'light';
    const colors = [
        tokens.procedural.baseTint[mode],
        (material.accentTint ?? tokens.procedural.accentTint)[mode],
        tokens.procedural.highlightTint[mode],
        tokens.procedural.innerShade[mode],
    ];
    return [
        ...colors.flatMap(parseColor),
        material.refractionAmount,
        material.chromaticAberration,
        material.highlightAlpha,
        tokens.procedural.noiseStrength,
        material.opacity ?? 1,
        material.radius,
    ];
}

const preview: AppPreviewKit = { Scope: PreviewScope, Panel: PreviewPanel, materials: previewMaterials };

/**
 * Native renderer diagnostics.
 *
 * The engine and its counters live in the renderer, but the pages that record
 * performance runs are product screens. Exposing them here keeps those screens
 * free of a package import while changing nothing about how the runs work.
 */
const diagnostics: AppOpticalDiagnostics = {
    getEngine: () => GlassUI.getGlassNativeEngine(),
    setEngine: (engine) => GlassUI.setGlassNativeEngine(engine),
    setTelemetryEnabled: (enabled) => GlassUI.setLiquidGlassPerformanceTelemetryEnabled(enabled),
    beginScrollSession: (page) => GlassUI.beginEffectiveScrollFpsSession(page),
    getStats: () => GlassUI.getLiquidGlassPerformanceStats(),
    setSharedPass: (enabled, probe) => {
        GlassUI.setSharedPassEnabled(enabled);
        GlassUI.setSharedPassProbe(probe);
    },
};

export const liquidGlassAdapter: AppUIAdapter = {
    name: 'liquidGlass',
    Provider,
    MaterialScope,
    resolveTheme,
    hasAmbientBackdrop: liquidGlassHasAmbientBackdrop,
    Overlay,
    preview,
    diagnostics,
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
        route: {
            setEngine: (engine) => GlassUI.setGlassRuntime({ engine }),
            freeze: (providerId) => GlassUI.glassController.freeze(providerId),
            oneShot: (providerId) => GlassUI.glassController.oneShot(providerId),
            resume: (providerId) => GlassUI.glassController.resume(providerId),
        },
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

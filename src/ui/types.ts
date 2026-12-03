import type { ComponentProps, ReactNode } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type {
    FlatList,
    GestureResponderEvent,
    TextInputProps,
    PressableProps,
    FlatListProps,
    ScrollView,
    ScrollViewProps,
    StyleProp,
    TextProps,
    TextStyle,
    ViewStyle,
} from 'react-native';
import type { FlashListProps, FlashListRef, ListRenderItem } from '@shopify/flash-list';
import type { SharedValue } from 'react-native-reanimated';

/**
 * The application's own UI contract.
 *
 * NewHu consumes two independent component libraries and must be able to run
 * either one without business pages knowing which is mounted. This file is the
 * only vocabulary the business layer is allowed to use: it is derived from the
 * real call sites in `app/` and `src/`, not from either library's internals.
 *
 * Rules that keep the two libraries swappable:
 *  - nothing here names a library type (`HyperTheme`, `GlassTokens`, …);
 *  - a component that both libraries implement appears once, with the union of
 *    the props the pages actually pass;
 *  - a capability only one library has (glass optical sampling, a route scene
 *    capture scope) is declared once, marked optional, and the adapter for the
 *    other library leaves it unimplemented — never silently substituted.
 */

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

/** The two component libraries this application can run. */
export type AppThemeName = 'hyperos' | 'liquidGlass';

export type AppearanceMode = 'light' | 'dark';

/**
 * Semantic colour roles for business pages.
 *
 * Both libraries publish this exact role set — 60 roles, verified identical —
 * because both were built from the same reference palettes. Naming all of them
 * here is what lets page code colour its own badges, charts and chips without
 * importing either library's token tree, and it is why the role list can be
 * shared rather than reduced to a subset that would silently drop call sites.
 *
 * `onBackdrop*` are the application's own addition: foreground roles for text
 * drawn over a wallpaper or the glass ambient scene.
 */
export interface AppThemeColors {
    background: string;
    border: string;
    card: string;
    disabledOnPrimary: string;
    disabledOnPrimaryButton: string;
    disabledOnSecondary: string;
    disabledOnSecondaryVariant: string;
    disabledOnSurface: string;
    disabledPrimary: string;
    disabledPrimaryButton: string;
    disabledPrimarySlider: string;
    disabledSecondary: string;
    disabledSecondaryVariant: string;
    dividerLine: string;
    error: string;
    errorContainer: string;
    notification: string;
    onBackground: string;
    onBackgroundVariant: string;
    onError: string;
    onErrorContainer: string;
    onGlass: string;
    onGlassMuted: string;
    onGlassSecondary: string;
    onPrimary: string;
    onPrimaryContainer: string;
    onPrimaryVariant: string;
    onSecondary: string;
    onSecondaryContainer: string;
    onSecondaryContainerVariant: string;
    onSecondaryVariant: string;
    onSurface: string;
    onSurfaceContainer: string;
    onSurfaceContainerHigh: string;
    onSurfaceContainerHighest: string;
    onSurfaceContainerVariant: string;
    onSurfaceSecondary: string;
    onSurfaceVariantActions: string;
    onSurfaceVariantSummary: string;
    onTertiaryContainer: string;
    outline: string;
    primary: string;
    primaryContainer: string;
    primaryVariant: string;
    secondary: string;
    secondaryContainer: string;
    secondaryContainerVariant: string;
    secondaryVariant: string;
    sliderBackground: string;
    sliderKeyPoint: string;
    sliderKeyPointForeground: string;
    surface: string;
    surfaceContainer: string;
    surfaceContainerHigh: string;
    surfaceContainerHighest: string;
    surfaceVariant: string;
    tertiaryContainer: string;
    tertiaryContainerVariant: string;
    text: string;
    windowDimming: string;
    /** Text over a wallpaper or ambient scene (glass-aware). */
    onBackdrop: string;
    onBackdropSecondary: string;
    /**
     * Hairline colour alias.
     *
     * The palettes name this role `dividerLine`; React Navigation's theme wants
     * `border`. Both are derived from the same value so a page can use whichever
     * name reads better at the call site.
     */
    divider: string;
}

/** Layout geometry a business page needs for its own spacing decisions. */
export interface AppThemeMetrics {
    /** Collapsed top bar height without the safe-area inset. */
    topBarCollapsedHeight: number;
    /** Navigation bar content height. */
    navigationBarHeight: number;
    /** Search accessory height. */
    searchBarMinHeight: number;
    /** Standard component corner radius. */
    componentRadius: number;
}

/**
 * Page-composition semantics a business page must honour.
 *
 * These are not visual tokens: they tell a page whether content runs under a
 * floating bar and therefore needs its own clearance, and whether the bottom
 * navigation floats above the content. Both families answer with the same
 * field names, so page layout code does not branch on which one is mounted.
 */
export interface AppThemeLayout {
    /** Content runs underneath the top bar and needs top clearance. */
    contentUnderlay: boolean;
    /** Top bar floats over content rather than sitting in normal flow. */
    topBarFloating: boolean;
    /** Bottom navigation floats above content and needs bottom clearance. */
    bottomNavigationFloating: boolean;
    /** Selected tab glyph tint role. */
    selectedTabIconColor: 'primary' | 'onSurfaceContainer';
    /** Bottom navigation presentation: floating glass bar or a solid bar. */
    bottomNavigationStyle: 'glassTabBar' | 'navigationBar';
    /** Page content background is transparent so a backdrop shows through. */
    pageBackgroundTransparent: boolean;
}

/**
 * Spacing and radius scale for business-owned layout.
 *
 * Pages compose their own padding and gaps, so the scale is part of the
 * application contract. Both libraries use the same values, which is why a
 * page's own layout does not shift when the theme family changes.
 */
export interface AppThemeSpacing {
    none: number;
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
}

export interface AppThemeRadius {
    component: number;
    tab: number;
    /** Inset contour used by tab rows and inline media. */
    tabContour: number;
    full: number;
}

/**
 * The resolved application theme.
 *
 * Deliberately small: it carries the appearance, the family, semantic colours
 * and the handful of metrics page code reads. Everything visual that belongs
 * to a control is the control's business.
 */
export interface AppTheme {
    name: AppThemeName;
    dark: boolean;
    colors: AppThemeColors;
    metrics: AppThemeMetrics;
    layout: AppThemeLayout;
    spacing: AppThemeSpacing;
    radius: AppThemeRadius;
    /**
     * The library's own theme object, already adjusted for the chosen backdrop.
     *
     * The application never reads it: it is carried here so the adapter can hand
     * it to the library's provider instead of letting the provider rebuild a
     * theme from `mode` alone and lose the wallpaper adjustment.
     */
    library?: unknown;
}

// ---------------------------------------------------------------------------
// Provider / adapter scope
// ---------------------------------------------------------------------------

export interface AppUIProviderProps {
    theme: AppThemeName;
    mode: 'light' | 'dark' | 'system';
    reducedMotion?: boolean;
    /**
     * The resolved theme, handed to the library so it does not rebuild its own.
     *
     * The application decides whether a wallpaper is present and adjusts surface
     * roles accordingly. A library provider given only `mode` would call its own
     * resolver, discard that adjustment, and paint opaque surfaces over the
     * wallpaper — the theme would disagree with the scene the app just chose.
     *
     * Typed as `unknown` here because the contract must not name a library type;
     * each adapter narrows it through its own library's exported type.
     */
    libraryTheme?: unknown;
    children: ReactNode;
}

/**
 * The scene scope a library needs around the whole application.
 *
 * Liquid Glass records a native backdrop here; HyperOS renders its children
 * unchanged. Keeping the slot in the adapter is what lets the root layout
 * mount exactly one library without importing either one.
 */
export interface AppMaterialScopeProps {
    /** Stable native provider identity; changing it remounts the recorder. */
    providerId?: string;
    /** Diagnostic: which settings benchmark case is mounted. */
    settingsBenchCase?: string;
    /**
     * Whether this family is the one the application resolved.
     *
     * Every registered scope stays mounted so the element types above the route
     * tree never change; an inactive scope must render its children unchanged and
     * record nothing. A family that only has itself registered always sees `true`.
     */
    active?: boolean;
    children: ReactNode;
}

// ---------------------------------------------------------------------------
// Optical capability
// ---------------------------------------------------------------------------

/**
 * A business panel that wants real optical glass when the mounted family has it.
 *
 * This is a capability, not a component: a page asks "does this family paint
 * glass?" and either wraps its own content in the optical panel or renders a
 * plain surface. That keeps a page's layout identical under both families while
 * letting the glass family use its real materials instead of a flat tint.
 */
export interface AppOpticalPanelProps {
    /** Material role: `surface`, `card`, `preferencePanel`, `bar`, … */
    variant?: AppGlassVariant;
    /** Invalidation role; a recycled list row uses `recycledCard`. */
    surfaceRole?: AppGlassSurfaceRole;
    positioning?: 'inFlow' | 'floating';
    sampling?: 'local' | 'backdrop';
    style?: ViewStyle;
    contentStyle?: ViewStyle;
    children: ReactNode;
}

export interface AppOpticalCapability {
    /** The optical surface itself. */
    Panel: React.ComponentType<AppOpticalPanelProps>;
    /** Route-transition capture control for the native recorder. */
    route: AppOpticalRouteControl;
    /** Corner radius the family's panel material uses. */
    panelRadius: number;
    /** Base tint painted over an overlay that already has a surface. */
    tint: (dark: boolean) => string;
}

/**
 * Route-transition capture control for a family that records the scene.
 *
 * A navigation transition is a native event, so the layout has to tell the
 * renderer when to freeze, take a one-shot capture, or resume live sampling.
 * Exposing it here keeps the root layout free of any renderer import.
 */
export interface AppOpticalRouteControl {
    /**
     * Choose the engine before any provider mounts.
     *
     * Called once at module scope: switching it later would replace the native
     * surface tree, which a theme change must never do.
     */
    setEngine(engine: AppGlassEngine): void;
    /** Stop capturing while a closing transition runs. */
    freeze(providerId: string): void;
    /** Capture a single frame for an opening transition. */
    oneShot(providerId: string): void;
    /** Resume live sampling after a transition settles. */
    resume(providerId: string): void;
}

/**
 * Renderer diagnostics.
 *
 * Present only for a family that runs a native optical engine. A page that wants
 * to record a performance run asks whether the capability exists instead of
 * importing the engine, so the page has no dependency on the renderer package.
 */
export interface AppOpticalDiagnostics {
    /** Engine currently driving the native surfaces. */
    getEngine(): AppGlassEngine;
    /** Force an engine for the duration of a measurement run. */
    setEngine(engine: AppGlassEngine): void;
    /** Turn frame/capture counters on or off. */
    setTelemetryEnabled(enabled: boolean): void;
    /** Begin a scroll-FPS sampling window labelled with a page name. */
    beginScrollSession(page: string): void;
    /** Read the counters; `null` when no native module is attached. */
    getStats(): Promise<Readonly<Record<string, number>> | null>;
    /**
     * Verification hook: drive the shared glass pass so a single build can
     * capture pass-on and pass-off frames of the same content.
     */
    setSharedPass(enabled: boolean, probe: boolean): void;
}

/** The native engine implementations a diagnostic run can select. */
export type AppGlassEngine = 'core' | 'legacy';

/**
 * A layer placed above page content that still exposes the family's optical
 * surface to whatever it contains.
 */
export interface AppOverlayProps {
    children: ReactNode;
    zIndex?: number;
}

/**
 * Preview kit for the theme picker.
 *
 * The picker is the one screen that must draw a family that is *not* mounted, so
 * it cannot read the runtime context. It reads this kit from the registry
 * instead, which keeps the page free of any library import while still drawing
 * the family's real materials rather than an imitation.
 */
export interface AppPreviewKit {
    /** Publishes the family's optical tokens to the surfaces inside it. */
    Scope: React.ComponentType<AppPreviewScopeProps>;
    /** A surface drawn against a local backdrop, for a thumbnail. */
    Panel: React.ComponentType<AppPreviewPanelProps>;
    /**
     * Flat material numbers for the native thumbnail renderer.
     *
     * Returns an empty array for a family with no optical material, which is how
     * the picker knows to draw a solid thumbnail instead.
     */
    materials: (dark: boolean, variant: AppGlassPreviewVariant) => AppPreviewMaterial;
}

/** Surface roles a thumbnail can show. */
export type AppGlassPreviewVariant = 'bar' | 'card' | 'tabBar';

export interface AppPreviewScopeProps {
    children: ReactNode;
    dark: boolean;
}

/**
 * Material numbers for the native thumbnail renderer.
 *
 * The picker hands these to a native view, so the shape is a flat number array in
 * a fixed order: four RGBA colours, then refraction, aberration, highlight, noise,
 * opacity and radius. Deriving them from the family's tokens is the library's
 * job, not the page's.
 */
export type AppPreviewMaterial = number[];

export interface AppPreviewPanelProps {
    variant: AppGlassVariant;
    floating?: boolean;
    borderRadius?: number;
    borderColor?: string;
    style?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
    children?: ReactNode;
}

/** Per-component-library adapter. One file per library; see adapters/. */
export interface AppUIAdapter {
    name: AppThemeName;
    Provider: React.ComponentType<AppUIProviderProps>;
    MaterialScope: React.ComponentType<AppMaterialScopeProps>;
    /**
     * Build the semantic theme for this family.
     *
     * Lives on the adapter so the runtime can resolve a theme without naming a
     * library. `hasBackdrop` is the application's decision — a wallpaper, an
     * ambient scene, or neither — and each family interprets it in its own terms.
     */
    resolveTheme: (name: AppThemeName, dark: boolean, hasBackdrop: boolean) => AppTheme;
    /**
     * Whether this family supplies a scene of its own when the user picks none.
     *
     * An opaque system surface returns false; a family with an ambient background
     * returns true. The runtime asks instead of assuming.
     */
    hasAmbientBackdrop: () => boolean;
    components: AppComponentSet;
    widgets: AppWidgetSet;
    /** Whether this library paints real optical glass that samples the scene. */
    usesOpticalBackdrop: boolean;
    /**
     * Optical materials, present only for a family that paints glass.
     *
     * A page checks for this before asking for an optical panel; its absence is
     * how a non-optical family is detected, rather than a flag that callers must
     * remember to test separately.
     */
    optical?: AppOpticalCapability;
    /** Native renderer diagnostics, present only with an optical engine. */
    diagnostics?: AppOpticalDiagnostics;
    /**
     * Overlay layer for a bar that floats above page content.
     *
     * A floating overlay needs the family's optical context so controls inside it
     * render with the right material. The glass family supplies its own; the
     * in-flow family gets a plain absolutely-positioned passthrough, because it
     * has no material to preserve.
     */
    Overlay: React.ComponentType<AppOverlayProps>;
    /** Preview kit for the theme picker; drawn without mounting the family. */
    preview: AppPreviewKit;
    /**
     * Content inset a floating bottom bar needs below page content.
     * 0 for libraries whose navigation bar sits in normal flow.
     */
    getBottomBarInset: (bottomInset: number) => number;
}

// ---------------------------------------------------------------------------
// Component props
// ---------------------------------------------------------------------------

export type ButtonType = 'default' | 'primary';

export interface AppButtonProps {
    type?: ButtonType;
    onPress?: () => void;
    accessibilityLabel?: string;
    disabled?: boolean;
    accessibilityState?: PressableProps['accessibilityState'];
    style?: ViewStyle;
    contentStyle?: ViewStyle;
    children?: ReactNode;
}

export type CardFeedback = 'none' | 'sink' | 'tilt';

/**
 * Optical material profile.
 *
 * The full glass variant set, named here so a page can request a material role
 * without importing the renderer's types. A non-optical family ignores it.
 */
export type AppGlassVariant =
    | 'surface' | 'card' | 'bar' | 'tabBar' | 'tabBarShell'
    | 'tabSelectionIdle' | 'tabSelectionInteractive' | 'tabSelectionLens' | 'tabPreview'
    | 'search' | 'menu' | 'notification' | 'floating' | 'sheet' | 'dialog' | 'control'
    | 'preferencePanel' | 'lens';

/** How the renderer treats a surface's invalidation. */
export type AppGlassSurfaceRole = 'staticGroup' | 'recycledCard' | 'backdropOptical';

export interface AppCardProps {
    onPress?: () => void;
    onLongPress?: (event: GestureResponderEvent) => void;
    onPressIn?: () => void;
    feedback?: CardFeedback;
    showIndication?: boolean;
    holdDown?: boolean;
    /** Optical material role; a non-optical family ignores it. */
    glassVariant?: AppGlassVariant;
    /** Invalidation role; a non-optical family ignores it. */
    surfaceRole?: AppGlassSurfaceRole;
    accessibilityLabel?: string;
    contentStyle?: StyleProp<ViewStyle>;
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
}

export interface AppSwitchProps {
    value?: boolean;
    onValueChange?: (value: boolean) => void;
    disabled?: boolean;
    interactive?: boolean;
    /** Solid outer backdrop for a glass toggle sitting on a card. */
    referenceBackdropColor?: string;
}

export interface AppCheckboxProps {
    value?: boolean;
    onValueChange?: (value: boolean) => void;
    disabled?: boolean;
    accessibilityLabel?: string;
}

export interface AppSliderProps {
    value?: number;
    onValueChange?: (value: number) => void;
    onSlidingComplete?: (value: number) => void;
    minimumValue?: number;
    maximumValue?: number;
    step?: number;
    disabled?: boolean;
    showKeyPoints?: boolean;
    keyPoints?: number[];
    magnetThreshold?: number;
    accessibilityLabel?: string;
    style?: ViewStyle;
}

export interface AppSegmentedControlProps {
    tabs: string[];
    selected?: number;
    onSelect?: (index: number) => void;
    /** Glass-only: selected-lens refraction height (fixture parity tuning). */
    lensRefractionHeight?: number;
}

export interface AppSearchBarProps {
    value?: string;
    onChangeText?: (text: string) => void;
    /** Collapsed bar used as a navigation action instead of an editable field. */
    onPress?: () => void;
    onPressIn?: () => void;
    onSearch?: (value: string) => void;
    placeholder?: string;
    label?: string;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    actionText?: string;
    onAction?: () => void;
    cancelText?: string;
    horizontalPadding?: number;
    actionWidth?: number;
    actionPaddingHorizontal?: number;
    /** Glass-only: stop sampling the scene for offscreen pager pages. */
    glassRenderMode?: 'local' | 'backdrop';
    placeholderTextColor?: string;
    inputProps?: Partial<TextInputProps>;
    children?: ReactNode;
    style?: StyleProp<ViewStyle>;
}

export interface AppTopAppBarProps {
    title?: string;
    largeTitle?: string;
    subtitle?: string;
    large?: boolean;
    scrollY?: { value: number };
    expansion?: number;
    back?: (() => void) | boolean;
    /** Glass-only: which scene the optical backing samples. */
    samplingSource?: 'routeScene' | 'themeBackdrop';
    /** Glass-only: diagnostic override for the optical backing. */
    opticalBackingEnabled?: boolean;
    actions?: ReactNode;
    navigation?: ReactNode;
}

export interface AppNavigationBarItem {
    label: string;
}

/** Floating glass bottom bar. */
export interface AppGlassTabBarProps {
    items: { label: string }[];
    selected: number;
    bottomInset?: number;
    presentation?: 'floating' | 'inline';
    height?: number;
    width?: number | '100%';
    horizontalPadding?: number;
    shellRadius?: number;
    lensMaxWidth?: number;
    lensRefractionHeight?: number;
    accessibilityHint?: string;
    shellBackgroundColor?: string;
    onSelect: (index: number) => void;
    onSelectFromDrag?: (index: number) => void;
    renderIcon?: (item: { label: string }, index: number, selected: boolean) => ReactNode;
    renderItem?: (item: { label: string }, index: number, selected: boolean) => ReactNode;
}

export interface AppNavigationBarProps {
    items?: AppNavigationBarItem[];
    selected?: number;
    onSelect?: (index: number) => void;
    renderIcon?: (item: AppNavigationBarItem, index: number, selected: boolean) => ReactNode;
    showDivider?: boolean;
}

export interface AppDialogProps {
    visible?: boolean;
    onClose?: () => void;
    title?: string;
    summary?: string;
    closeOnClickModal?: boolean;
    children?: ReactNode | ((close: () => void) => ReactNode);
}

export interface AppBottomSheetProps {
    visible?: boolean;
    onClose?: () => void;
    title?: string;
    allowDismiss?: boolean;
    closeOnClickModal?: boolean;
    startAction?: ReactNode;
    endAction?: ReactNode;
    animationsEnabled?: boolean;
    onDismissed?: () => void;
    children?: ReactNode | ((close: () => void) => ReactNode);
}

export interface AppMenuItem {
    label: string;
    icon?: string;
    summary?: string;
    disabled?: boolean;
    onPress?: () => void;
}

export interface AppMenuProps {
    visible?: boolean;
    onClose?: () => void;
    anchor?: { x: number; y: number; width: number; height: number } | null;
    items?: AppMenuItem[];
    selectedIndex?: number;
}

export interface AppSnackbarProps {
    visible?: boolean;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
    withDismissAction?: boolean;
    onDismiss?: () => void;
    bottomInset?: number;
}

export interface AppToastProps extends AppSnackbarProps {
    tone?: 'info' | 'success' | 'error';
}

export interface AppListRowProps {
    title?: string;
    summary?: string;
    titleColor?: string;
    summaryColor?: string;
    style?: StyleProp<ViewStyle>;
    /** Leading glyph; both libraries name this slot `icon`. */
    icon?: ReactNode;
    trailing?: ReactNode;
    summaryNumberOfLines?: number;
    onPress?: () => void;
    onPressIn?: () => void;
    disabled?: boolean;
}

export interface AppInputProps {
    value?: string;
    onChangeText?: (text: string) => void;
    label?: string;
    placeholder?: string;
    disabled?: boolean;
    useLabelAsPlaceholder?: boolean;
    singleLine?: boolean;
    leading?: ReactNode;
    trailing?: ReactNode;
    onFocus?: TextInputProps['onFocus'];
    onBlur?: TextInputProps['onBlur'];
    inputProps?: Partial<TextInputProps>;
    style?: StyleProp<ViewStyle>;
}

/**
 * Typography preset names.
 *
 * Both libraries publish the same key set because they were built against the
 * same reference catalogs. Naming them here lets page code stay typed without
 * importing either library's `ThemeTypography`.
 */
export type AppTextType =
    | 'main'
    | 'paragraph'
    | 'body1'
    | 'body2'
    | 'button'
    | 'footnote1'
    | 'footnote2'
    | 'headline1'
    | 'headline2'
    | 'subtitle'
    | 'title1'
    | 'title2'
    | 'title3'
    | 'title4';

export type AppTextWeight = 'normal' | 'medium' | 'semibold' | 'bold' | number;

export interface AppTextProps extends TextProps {
    /** Typography preset. Pages name a role, not a family. */
    type?: AppTextType;
    weight?: AppTextWeight;
    color?: string;
    size?: number;
    align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
    children?: ReactNode;
    style?: TextStyle | TextStyle[];
}

export interface AppIconProps {
    /** Material Community glyph name. */
    name?: AppIconName;
    /** Legacy alias of `name`. */
    source?: string;
    size?: number;
    color?: string;
    opacity?: number;
    disabled?: boolean;
    style?: StyleProp<TextStyle>;
}

export interface AppDividerProps {
    orientation?: 'horizontal' | 'vertical';
    thickness?: number;
    color?: string;
    style?: ViewStyle;
}

/**
 * Pressable.
 *
 * Extends React Native's own `PressableProps` because both libraries forward
 * them straight through: a press target needs the full accessibility and
 * responder surface, not the handful of handlers an app might name.
 */
export interface AppPressableProps extends PressableProps {
    /** Render the standard press veil while this surface is pressed. */
    showIndication?: boolean;
    indicationColor?: string;
    indicationRadius?: number;
}

export interface AppPageScaffoldProps {
    topBar?: ReactNode;
    topBarHeight?: number;
    searchAccessory?: ReactNode;
    searchAccessoryHeight?: number;
    searchAccessoryTopSpacing?: number;
    searchAccessoryBottomSpacing?: number;
    /** Glass-only: disable live route scene capture (A/B diagnostics). */
    routeBackdropCaptureEnabled?: boolean;
    /** Glass-only: an inactive page stops publishing glass surfaces. */
    active?: boolean;
    style?: ViewStyle;
    children: ReactNode;
}

// ---------------------------------------------------------------------------
// Page templates
// ---------------------------------------------------------------------------

export interface AppPageScrollViewProps extends ScrollViewProps {
    pageScrollRef?: React.Ref<ScrollView>;
}

export interface AppPageFlatListProps<ItemT> extends FlatListProps<ItemT> {
    listRef?: React.Ref<FlatList<ItemT>>;
}

export interface AppPageFlashListProps<ItemT> extends FlashListProps<ItemT> {
    listRef?: React.Ref<FlashListRef<ItemT>>;
}

export interface AppListLikeProps {
    listRef?: React.Ref<unknown>;
}

export interface AppPageContentProps {
    style?: StyleProp<ViewStyle>;
    children: ReactNode;
}

export interface AppSettingsPageSection {
    key: string;
    node: React.ReactElement;
}

export interface AppSettingsPageProps {
    title: string;
    back?: () => void;
    actions?: ReactNode;
    sections: readonly AppSettingsPageSection[];
    footer?: ReactNode;
    overlays?: ReactNode;
    contentContainerStyle?: StyleProp<ViewStyle>;
    keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
    showsVerticalScrollIndicator?: boolean;
    testID?: string;
}

export interface AppStaticSettingsPageProps extends Omit<ScrollViewProps, 'children' | 'contentContainerStyle'> {
    title: string;
    back?: () => void;
    actions?: ReactNode;
    topBar?: React.ReactElement | null;
    contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
    footer?: ReactNode;
    overlays?: ReactNode;
    scaffoldStyle?: ViewStyle;
    /** Glass-only: disable live route capture for the A/B diagnostic. */
    routeBackdropCaptureEnabled?: boolean;
    children: ReactNode;
}

export interface AppSettingsSectionProps {
    title: string;
    children: ReactNode;
    style?: ViewStyle;
}

export interface AppFeedPageProps<ItemT> {
    title?: string;
    back?: () => void;
    actions?: ReactNode;
    topBar?: React.ReactElement | null;
    /** Glass-only: inactive pager pages stop publishing glass surfaces. */
    active?: boolean;
    searchAccessory?: ReactNode;
    searchAccessoryHeight?: number;
    searchAccessoryTopSpacing?: number;
    searchAccessoryBottomSpacing?: number;
    data?: readonly ItemT[];
    renderItem?: ListRenderItem<ItemT>;
    keyExtractor?: NonNullable<FlashListProps<ItemT>['keyExtractor']>;
    header?: React.ReactElement | null;
    footer?: React.ReactElement | null;
    refreshing?: boolean;
    onRefresh?: () => void;
    onEndReached?: () => void;
    onEndReachedThreshold?: number;
    onScrollBeginDrag?: FlashListProps<ItemT>['onScrollBeginDrag'];
    emptyContent?: React.ReactElement | null;
    contentContainerStyle?: ViewStyle;
    keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
    testID?: string;
    children?: ReactNode;
}

// ---------------------------------------------------------------------------
// Shared widgets with no app-level prop mapping
// ---------------------------------------------------------------------------

/**
 * Secondary widgets a business page composes with directly.
 *
 * These have identical props in both libraries, so they pass through the
 * adapter unchanged. They are part of the contract because pages use them and
 * because a third library would have to supply them.
 */
export interface AppPressableScaleProps extends Omit<PressableProps, 'style'> {
    /** Scale while pressed. */
    scale?: number;
    children?: ReactNode;
    style?: ViewStyle;
}

export interface AppPressIndicationProps {
    /** 1 while pressed, 0 otherwise. */
    pressed: SharedValue<number>;
    color: string;
    radius?: number;
    style?: ViewStyle;
    /** Peak opacity of the veil at full press. */
    intensity?: number;
}

export interface AppPreferenceGroupProps {
    title: string;
    children: ReactNode;
    style?: ViewStyle;
}

export interface AppSurfaceGroupProps {
    children: ReactNode;
    style?: ViewStyle;
}

export interface AppProgressIndicatorProps {
    progress?: number;
    indeterminate?: boolean;
    height?: number;
}

export interface AppNumberWheelProps {
    value: number;
    min?: number;
    max: number;
    step?: number;
    onChange: (value: number) => void;
}

/** Material Community glyph names — the set both libraries render. */
export type AppIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Glass action button skin. */
export type AppGlassButtonAppearance = 'transparent' | 'surface' | 'tinted';
export type AppGlassButtonSize = 'small' | 'medium' | 'large';
export type AppGlassButtonShape = 'capsule' | 'rounded' | 'circle';

export interface AppGlassButtonProps {
    appearance?: AppGlassButtonAppearance;
    tintColor?: string;
    samplingSource?: 'routeScene' | 'themeBackdrop';
    displacementOnlyDebug?: boolean;
    size?: AppGlassButtonSize;
    shape?: AppGlassButtonShape;
    disabled?: boolean;
    onPress?: () => void;
    style?: ViewStyle;
    children?: ReactNode;
}

export interface AppGlassFabProps {
    accessibilityLabel: string;
    onPress: () => void;
    children: ReactNode | ((foregroundColor: string) => ReactNode);
    size?: number;
    style?: ViewStyle;
    primary?: boolean;
    interactive?: boolean;
}

/** Glass tab bar item; the glass kit renders its own selected-tab lens. */
/**
 * Reference slider: normalized [0,1] position.
 *
 * Deliberately a different contract from `Slider`: the glass reference fixture
 * sweeps a fraction against a pinned screenshot, so it never needs min/max
 * semantics. Keeping them apart stops the fixture's fractions from being
 * silently reinterpreted as absolute values.
 */
export interface AppReferenceSliderProps {
    fraction?: number;
    onValueChange?: (fraction: number) => void;
    onSlidingComplete?: (fraction: number) => void;
    disabled?: boolean;
    accessibilityLabel?: string;
    style?: ViewStyle;
}

export interface AppReferenceTabBarItem {
    label: string;
}

export interface AppReferenceTabBarProps {
    items: AppReferenceTabBarItem[];
    selected: number;
    onSelect: (index: number) => void;
    height?: number;
    indicatorInset?: number;
    renderIcon?: (index: number, active: boolean) => ReactNode;
    style?: ViewStyle;
    accessibilityLabel?: string;
    /**
     * Fixture-only indicator material override.
     *
     * The parity harness sweeps the selected-tab lens against a pinned
     * screenshot, so it must be able to substitute one optical profile. It is
     * a diagnostic input; production never sets it.
     */
    indicatorOptics?: {
        refractionHeight: number;
        refractionAmount: number;
        blurRadius: number;
        saturation: number;
        highlightAlpha: number;
        surfaceColor: { light: string; dark: string };
    };
}

export interface AppFlightIconProps {
    size?: number;
    color: string;
}

/** Where a component is rendered; an overlay already painted its surface. */
export type AppSurfaceEnvironment = 'page' | 'glassOverlay';

export interface AppWidgetSet {
    PressableScale: React.ComponentType<AppPressableScaleProps>;
    PressIndication: React.ComponentType<AppPressIndicationProps>;
    PreferenceGroup: React.ComponentType<AppPreferenceGroupProps>;
    SurfaceGroup: React.ComponentType<AppSurfaceGroupProps>;
    ProgressIndicator: React.ComponentType<AppProgressIndicatorProps>;
    NumberWheel: React.ComponentType<AppNumberWheelProps>;
    /**
     * Optical-only affordances.
     *
     * These exist in the glass kit because they are what its controls are made
     * of. A non-optical library has no equivalent, so the slots are optional and
     * the app-level wrappers render a plain substitute for that family rather
     * than pretending the glass control is there.
     */
    GlassFab?: React.ComponentType<AppGlassFabProps>;
    ReferenceSlider?: React.ComponentType<AppReferenceSliderProps>;
    GlassButton?: React.ComponentType<AppGlassButtonProps>;
    GlassTabBar?: React.ComponentType<AppGlassTabBarProps>;
    /** Publishes the current route capture source to floating route chrome. */
    RouteGlassCaptureScope?: React.ComponentType<{ children: React.ReactNode; active?: boolean }>;
    ReferenceTabBar?: React.ComponentType<AppReferenceTabBarProps>;
    FlightIcon?: React.ComponentType<AppFlightIconProps>;
    /** Semantic inset a page's scroll content needs under a floating bar. */
    usePageContentInset: () => number;
    /** Whether an ancestor already painted a surface (nested cards). */
    useSurfaceEnvironment: () => AppSurfaceEnvironment;
}

// ---------------------------------------------------------------------------
// The full component set
// ---------------------------------------------------------------------------

/**
 * Every component a business page may import from `@/src/ui`.
 *
 * `Screen` is application-owned: it is the only entry that decides which
 * library subtree is mounted, so switching theme never remounts the app.
 */
export interface AppComponentSet {
    Button: React.ComponentType<AppButtonProps>;
    Card: React.ComponentType<AppCardProps>;
    Switch: React.ComponentType<AppSwitchProps>;
    Checkbox: React.ComponentType<AppCheckboxProps>;
    Slider: React.ComponentType<AppSliderProps>;
    SegmentedControl: React.ComponentType<AppSegmentedControlProps>;
    SearchBar: React.ComponentType<AppSearchBarProps>;
    TopAppBar: React.ComponentType<AppTopAppBarProps>;
    NavigationBar: React.ComponentType<AppNavigationBarProps>;
    Dialog: React.ComponentType<AppDialogProps>;
    BottomSheet: React.ComponentType<AppBottomSheetProps>;
    Menu: React.ComponentType<AppMenuProps>;
    Snackbar: React.ComponentType<AppSnackbarProps>;
    Toast: React.ComponentType<AppToastProps>;
    ListRow: React.ComponentType<AppListRowProps>;
    Input: React.ComponentType<AppInputProps>;
    Text: React.ComponentType<AppTextProps>;
    Icon: React.ComponentType<AppIconProps>;
    Divider: React.ComponentType<AppDividerProps>;
    Pressable: React.ComponentType<AppPressableProps>;
    PageScaffold: React.ComponentType<AppPageScaffoldProps>;
    PageScrollView: React.ComponentType<AppPageScrollViewProps>;
    PageFlatList: <ItemT>(props: AppPageFlatListProps<ItemT>) => React.ReactElement;
    PageFlashList: <ItemT>(props: AppPageFlashListProps<ItemT>) => React.ReactElement;
    PageContent: React.ComponentType<AppPageContentProps>;
    SettingsPage: React.ComponentType<AppSettingsPageProps>;
    StaticSettingsPage: React.ComponentType<AppStaticSettingsPageProps>;
    SettingsSection: React.ComponentType<AppSettingsSectionProps>;
    FeedPage: <ItemT>(props: AppFeedPageProps<ItemT>) => React.ReactElement;
}

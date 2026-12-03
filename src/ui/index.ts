/**
 * The application UI layer.
 *
 * Business pages import components and theme from here and never from a
 * component library directly. This module is the only place that knows which
 * libraries exist, and `useAppTheme` / `ThemeProvider` are the only place that
 * decides which one is mounted.
 */
export * from './components';
export * from './widgets';
export { AppUIHost } from './AppUIHost';
export {
    UIProvider,
    useUIRuntime,
    useAppUITheme,
    useActiveAdapter,
    useUIRuntimeValue,
} from './ThemeProvider';
export { useAppUITheme as useTheme } from './ThemeProvider';
export type { BackdropKind } from './ThemeProvider';
export { APP_THEME_NAMES, THEME_CHOICES, isAppThemeName, normalizeThemeName } from './themeFamilies';
export { resolveAdapter, uiRegistry } from './registry';
export type {
    AppFeedPageProps as FeedPageProps,
    AppCardProps as CardProps,
    AppButtonProps as ButtonProps,
    AppOpticalCapability,
    AppOpticalPanelProps,
    AppBottomSheetProps,
    AppGlassFabProps,
    AppNumberWheelProps,
    AppPreferenceGroupProps,
    AppPressableScaleProps,
    AppPressIndicationProps,
    AppProgressIndicatorProps,
    AppReferenceTabBarProps,
    AppReferenceTabBarItem,
    AppSurfaceEnvironment,
    AppSurfaceGroupProps,
    AppFlightIconProps,
    AppButtonProps,
    AppCardProps,
    AppCheckboxProps,
    AppComponentSet,
    AppDialogProps,
    AppDividerProps,
    AppFeedPageProps,
    AppIconProps,
    AppInputProps,
    AppListRowProps,
    AppMenuProps,
    AppMenuItem,
    AppNavigationBarProps,
    AppNavigationBarItem,
    AppPageContentProps,
    AppPageFlashListProps,
    AppPageFlatListProps,
    AppPageScaffoldProps,
    AppPageScrollViewProps,
    AppPressableProps,
    AppSearchBarProps,
    AppSegmentedControlProps,
    AppSettingsPageProps,
    AppSettingsPageSection,
    AppSettingsSectionProps,
    AppSliderProps,
    AppSnackbarProps,
    AppToastProps,
    AppStaticSettingsPageProps,
    AppSwitchProps,
    AppTextProps,
    AppTextType,
    AppTextWeight,
    AppWidgetSet,
    AppTheme,
    AppThemeColors,
    AppThemeMetrics,
    AppThemeName,
    AppTopAppBarProps,
    AppUIAdapter,
    AppUIProviderProps,
    AppearanceMode,
    ButtonType,
    CardFeedback,
} from './types';

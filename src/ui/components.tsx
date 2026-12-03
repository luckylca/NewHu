import React from 'react';
import { useUIRuntime } from './ThemeProvider';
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
    AppTopAppBarProps,
} from './types';

/**
 * Application component entry points.
 *
 * Every wrapper reads the component set from the runtime context and renders
 * that exact component type. The set is a module-level constant on each
 * adapter, so its identity never changes across renders — switching theme
 * swaps libraries deliberately, and everything else keeps its element type,
 * list state and scroll position.
 *
 * The wrappers are thin on purpose: no hooks are called per wrapper beyond the
 * context read, so an adapter cannot break hook ordering, and no prop is
 * invented at this layer.
 */

function useComponents(): AppComponentSet {
    return useUIRuntime().components;
}

export function Button(props: AppButtonProps) {
    const Component = useComponents().Button;
    return <Component {...props} />;
}

export function Card(props: AppCardProps) {
    const Component = useComponents().Card;
    return <Component {...props} />;
}

export function Switch(props: AppSwitchProps) {
    const Component = useComponents().Switch;
    return <Component {...props} />;
}

export function Checkbox(props: AppCheckboxProps) {
    const Component = useComponents().Checkbox;
    return <Component {...props} />;
}

export function Slider(props: AppSliderProps) {
    const Component = useComponents().Slider;
    return <Component {...props} />;
}

export function SegmentedControl(props: AppSegmentedControlProps) {
    const Component = useComponents().SegmentedControl;
    return <Component {...props} />;
}

export function SearchBar(props: AppSearchBarProps) {
    const Component = useComponents().SearchBar;
    return <Component {...props} />;
}

export function TopAppBar(props: AppTopAppBarProps) {
    const Component = useComponents().TopAppBar;
    return <Component {...props} />;
}

export function NavigationBar(props: AppNavigationBarProps) {
    const Component = useComponents().NavigationBar;
    return <Component {...props} />;
}

export function Dialog(props: AppDialogProps) {
    const Component = useComponents().Dialog;
    return <Component {...props} />;
}

export function BottomSheet(props: AppBottomSheetProps) {
    const Component = useComponents().BottomSheet;
    return <Component {...props} />;
}

export function Menu(props: AppMenuProps) {
    const Component = useComponents().Menu;
    return <Component {...props} />;
}

export function Snackbar(props: AppSnackbarProps) {
    const Component = useComponents().Snackbar;
    return <Component {...props} />;
}

export function Toast(props: AppToastProps) {
    const Component = useComponents().Toast;
    return <Component {...props} />;
}

export function ListRow(props: AppListRowProps) {
    const Component = useComponents().ListRow;
    return <Component {...props} />;
}

export function Input(props: AppInputProps) {
    const Component = useComponents().Input;
    return <Component {...props} />;
}

export function Text(props: AppTextProps) {
    const Component = useComponents().Text;
    return <Component {...props} />;
}

export function Icon(props: AppIconProps) {
    const Component = useComponents().Icon;
    return <Component {...props} />;
}

export function Divider(props: AppDividerProps) {
    const Component = useComponents().Divider;
    return <Component {...props} />;
}

export function Pressable(props: AppPressableProps) {
    const Component = useComponents().Pressable;
    return <Component {...props} />;
}

export function PageScaffold(props: AppPageScaffoldProps) {
    const Component = useComponents().PageScaffold;
    return <Component {...props} />;
}

// ---- Page templates -------------------------------------------------------

export function PageScrollView(props: AppPageScrollViewProps) {
    const Component = useComponents().PageScrollView;
    return <Component {...props} />;
}

export function PageFlatList<ItemT>(props: AppPageFlatListProps<ItemT>) {
    const Component = useComponents().PageFlatList;
    return <Component<ItemT> {...props} />;
}

export function PageFlashList<ItemT>(props: AppPageFlashListProps<ItemT>) {
    const Component = useComponents().PageFlashList;
    return <Component<ItemT> {...props} />;
}

export function PageContent(props: AppPageContentProps) {
    const Component = useComponents().PageContent;
    return <Component {...props} />;
}

export function SettingsPage(props: AppSettingsPageProps) {
    const Component = useComponents().SettingsPage;
    return <Component {...props} />;
}

export function StaticSettingsPage(props: AppStaticSettingsPageProps) {
    const Component = useComponents().StaticSettingsPage;
    return <Component {...props} />;
}

export function SettingsSection(props: AppSettingsSectionProps) {
    const Component = useComponents().SettingsSection;
    return <Component {...props} />;
}

export function FeedPage<ItemT>(props: AppFeedPageProps<ItemT>) {
    const Component = useComponents().FeedPage;
    return <Component<ItemT> {...props} />;
}

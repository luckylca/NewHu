import React from 'react';
import { View } from 'react-native';
import { useUIRuntime } from './ThemeProvider';
import { Button, Icon, NavigationBar, SegmentedControl, Slider } from './components';
import type {
    AppGlassFabProps,
    AppIconProps,
    AppPressableScaleProps,
    AppPressIndicationProps,
    AppPreferenceGroupProps,
    AppProgressIndicatorProps,
    AppGlassTabBarProps,
    AppOpticalPanelProps,
    AppReferenceSliderProps,
    AppGlassButtonProps,
    AppReferenceTabBarProps,
    AppSurfaceGroupProps,
    AppWidgetSet,
} from './types';

/**
 * Secondary widget entry points.
 *
 * Same pattern as `components.tsx`: read the widget set from the runtime and
 * render that exact type. The four optical-only widgets need one extra step —
 * HyperOS has no glass affordance, so the wrapper substitutes the plain
 * equivalent that library does have instead of rendering nothing. Substitution
 * is explicit and local; it is not a fake glass control and it never reaches a
 * page that expects optical behaviour.
 */

function useWidgets(): AppWidgetSet {
    return useUIRuntime().widgets;
}

export function PressableScale(props: AppPressableScaleProps) {
    const Component = useWidgets().PressableScale;
    return <Component {...props} />;
}

export function PressIndication(props: AppIndicationProps) {
    const Component = useWidgets().PressIndication;
    return <Component {...props} />;
}

type AppIndicationProps = AppPressIndicationProps;

export function PreferenceGroup(props: AppPreferenceGroupProps) {
    const Component = useWidgets().PreferenceGroup;
    return <Component {...props} />;
}

export function SurfaceGroup(props: AppSurfaceGroupProps) {
    const Component = useWidgets().SurfaceGroup;
    return <Component {...props} />;
}

export function ProgressIndicator(props: AppProgressIndicatorProps) {
    const Component = useWidgets().ProgressIndicator;
    return <Component {...props} />;
}

export function NumberWheel(props: React.ComponentProps<AppWidgetSet['NumberWheel']>) {
    const Component = useWidgets().NumberWheel;
    return <Component {...props} />;
}

/**
 * Primary action in the glass kit's own button skin.
 *
 * HyperOS substitutes its primary button: same size, same press feedback, plain
 * opaque fill instead of an optical lens.
 */
export function GlassButton(props: AppGlassButtonProps) {
    const Component = useWidgets().GlassButton;
    if (Component) return <Component {...props} />;
    // HyperOS substitute: an opaque primary button of the same size class.
    const { size, disabled, onPress, style, children } = props;
    const scale = size === 'large' ? 1.15 : size === 'small' ? 0.85 : 1;
    return (
        <Button
            type="primary"
            disabled={disabled}
            onPress={onPress}
            style={{ minHeight: 40 * scale, borderRadius: props.shape === 'circle' ? 999 : undefined, ...style }}
        >
            {children}
        </Button>
    );
}

/**
 * Floating action button.
 *
 * Glass renders its optical lens; HyperOS renders a plain tinted circular
 * button with the same hit area, because HyperOS is an opaque visual language
 * with no floating glass material to sample.
 */
export function GlassFab(props: AppGlassFabProps) {
    const { widgets, theme } = useUIRuntime();
    if (widgets.GlassFab) {
        const Component = widgets.GlassFab;
        return <Component {...props} />;
    }
    const { children, accessibilityLabel, onPress, style, size = 56 } = props;
    const label = typeof children === 'function' ? children(theme.colors.onPrimary) : children;
    return (
        <View style={style} pointerEvents={props.interactive === false ? 'none' : undefined}>
            <Button
                type="primary"
                onPress={onPress}
                accessibilityLabel={accessibilityLabel}
                style={{ width: size, height: size, borderRadius: size / 2 }}
            >
                {label}
            </Button>
        </View>
    );
}

/**
 * Fraction slider for the glass reference fixture.
 *
 * HyperOS has no reference fixture, so the substitute maps the fraction onto
 * the plain slider's 0..1 range — the same gesture with the same readout.
 */
export function ReferenceSlider(props: AppReferenceSliderProps) {
    const Component = useWidgets().ReferenceSlider;
    if (Component) return <Component {...props} />;
    return (
        <Slider
            value={props.fraction ?? 1}
            minimumValue={0}
            maximumValue={1}
            step={0.05}
            disabled={props.disabled}
            accessibilityLabel={props.accessibilityLabel}
            onValueChange={props.onValueChange}
            onSlidingComplete={props.onSlidingComplete}
            style={props.style}
        />
    );
}

/** Tab bar for the glass reference fixture; segmented control elsewhere. */
export function ReferenceTabBar(props: AppReferenceTabBarProps) {
    const Component = useWidgets().ReferenceTabBar;
    if (Component) return <Component {...props} />;
    return (
        <SegmentedControl
            tabs={props.items.map((item) => item.label)}
            selected={props.selected}
            onSelect={props.onSelect}
        />
    );
}

/** Reference glyph; falls back to the library icon named by the caller. */
export function FlightIcon({ size, color }: AppIconProps & { color: string }) {
    const Component = useWidgets().FlightIcon;
    return Component ? <Component size={size} color={color} /> : <Icon name="send" size={size} color={color} />;
}

/** Semantic content inset for a page's scroll content under a floating bar. */
export function usePageContentInset(): number {
    const hook = useWidgets().usePageContentInset;
    return hook();
}

/** Whether an ancestor already painted a surface, so nested cards stay flat. */
export function useSurfaceEnvironment() {
    const hook = useWidgets().useSurfaceEnvironment;
    return hook();
}

/**
 * Optical panel.
 *
 * Renders the family's real glass surface when it has one, and a plain card
 * surface when it does not. The substitution is a *different material*, not a
 * hidden glass flag: the page's layout, radius and content stay identical.
 */
export function OpticalPanel({ children, style, contentStyle, variant = 'preferencePanel' }: AppOpticalPanelProps) {
    const { optical } = useUIRuntime();
    if (optical) {
        const Panel = optical.Panel;
        return <Panel variant={variant} style={style} contentStyle={contentStyle}>{children}</Panel>;
    }
    return (
        <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: 'transparent' }, style]}>
            <View style={contentStyle}>{children}</View>
        </View>
    );
}

/** Whether the mounted family paints real optical glass. */
export function useHasOpticalMaterial(): boolean {
    return Boolean(useUIRuntime().optical);
}

/**
 * Floating bottom bar.
 *
 * Liquid Glass renders its lens tab bar; HyperOS renders its own in-flow
 * navigation bar with the same items and selection, because an opaque family
 * has no floating glass shell to draw.
 */
export function GlassTabBar(props: AppGlassTabBarProps) {
    const Component = useWidgets().GlassTabBar;
    if (Component) return <Component {...props} />;
    return (
        <NavigationBar
            items={props.items}
            selected={props.selected}
            onSelect={props.onSelect}
            renderIcon={(item, index) => props.renderIcon?.(item, index, props.selected === index)}
        />
    );
}

/** Shares the current route's capture source with fixed route chrome. */
export function RouteGlassCaptureScope({ children, active = true }: { children: React.ReactNode; active?: boolean }) {
    const Scope = useWidgets().RouteGlassCaptureScope;
    return Scope ? <Scope active={active}>{children}</Scope> : <>{children}</>;
}

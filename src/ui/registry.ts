import { hyperosAdapter } from './adapters/hyperos';
import { liquidGlassAdapter } from './adapters/liquidGlass';
import { APP_THEME_NAMES, THEME_CHOICES, isAppThemeName, normalizeThemeName } from './themeFamilies';
import type { AppThemeName, AppUIAdapter } from './types';

/**
 * The application's theme registry.
 *
 * Adding a visual language later means adding one adapter file and one entry
 * here — the two existing component libraries are untouched, and no page code
 * changes because pages only ever see the application contract.
 *
 * The registry is a frozen module-level constant, never rebuilt per render, so
 * component identity stays stable and lists do not remount on theme changes.
 */
export const uiRegistry: Readonly<Record<AppThemeName, AppUIAdapter>> = Object.freeze({
    hyperos: hyperosAdapter,
    liquidGlass: liquidGlassAdapter,
});

/**
 * Every registered family, in a fixed order.
 *
 * The host and the route background mount one scope per entry so that no element
 * type above the route tree ever changes when the family does. Iterating the
 * registry — rather than naming families at each call site — means a third
 * language is one entry here and nothing else.
 */
export const uiAdapters: readonly AppUIAdapter[] = Object.freeze(
    APP_THEME_NAMES.map((name) => uiRegistry[name]),
);

/**
 * Resolve a theme family, defaulting to HyperOS.
 *
 * Takes an untrusted value: persisted settings can name a family this build no
 * longer ships.
 */
export function resolveAdapter(value: unknown): AppUIAdapter {
    return uiRegistry[normalizeThemeName(value)];
}

export { APP_THEME_NAMES, THEME_CHOICES, isAppThemeName, normalizeThemeName };

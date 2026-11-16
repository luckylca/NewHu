import type { AppThemeName } from './types';

/**
 * The registered theme families.
 *
 * Deliberately free of any component-library import: this module answers "which
 * families exist?" and "what does an unknown stored value normalise to?", which
 * the settings store and the tests need without mounting a library. The adapter
 * map itself lives in `registry.ts`.
 */
export const APP_THEME_NAMES: readonly AppThemeName[] = Object.freeze(['hyperos', 'liquidGlass']);

export function isAppThemeName(value: unknown): value is AppThemeName {
    return value === 'hyperos' || value === 'liquidGlass';
}

/**
 * Normalise a persisted theme family.
 *
 * Persisted settings are user-editable storage and may hold a family that was
 * removed (ColorOS), a value from a downgrade, or a hand-edited string. Every
 * unknown value resolves to the default family instead of reaching the registry
 * with no entry, which would otherwise throw on the first render after hydrate.
 */
export function normalizeThemeName(value: unknown): AppThemeName {
    return value === 'liquidGlass' ? 'liquidGlass' : 'hyperos';
}

/** Theme families the application offers, in display order. */
export const THEME_CHOICES: readonly { name: AppThemeName; title: string; summary: string }[] = Object.freeze([
    { name: 'hyperos', title: 'HyperOS', summary: '轻快、清晰的系统表面' },
    { name: 'liquidGlass', title: 'Liquid Glass', summary: '折射、柔焦与边缘高光' },
]);

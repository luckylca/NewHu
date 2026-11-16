import React from 'react';
import { UIProvider } from './ThemeProvider';
import type { UIRuntimeValue } from './ThemeProvider';
import { uiAdapters } from './registry';

/**
 * The single place the application mounts its component libraries.
 *
 * Both theme scopes are mounted permanently, and only *component selection*
 * changes when the family changes. That is deliberate.
 *
 * React destroys a subtree when the element type at a position changes, so
 * wrapping the routes in `Adapter.Provider` — HyperOS in one theme, Liquid Glass
 * in the other — meant every theme switch unmounted every route and rebuilt the
 * native recorder. Measured on device: three `AppBackground` scopes unmounted and
 * remounted on a single switch, which is exactly the page-tree reset this fixes.
 *
 * The cost of always mounting both is one extra context provider: each is a
 * theme object plus a motion flag, and each library's components read only their
 * own. Nothing renders. The native surface recorder is *not* mounted here — it
 * lives per route in `AppBackground`, where its position is the application's
 * choice.
 *
 * Layout:
 *
 *   AppUIHost                stable element types all the way down
 *     └ UIProvider           publishes the runtime to business pages
 *       └ Liquid Glass theme scope
 *         └ HyperOS theme scope
 *           └ application routes   never remounted by a theme change
 */
export function AppUIHost({
    runtime,
    reducedMotion,
    children,
}: {
    runtime: UIRuntimeValue;
    reducedMotion: boolean;
    children: React.ReactNode;
}) {
    const mode = runtime.dark ? 'dark' : 'light';

    // Fold the registered families into one nested tree. Order comes from the
    // registry, so adding a language needs no edit here.
    const scoped = uiAdapters.reduce<React.ReactNode>(
        (inner, adapter) => {
            // Bind to a local: a member expression like <adapter.Provider> is a
            // fresh component type each render and would remount the whole tree.
            const FamilyProvider = adapter.Provider;
            // Only the active family receives the resolved theme. An inactive one
            // resolves its own default and renders nothing, so it must not be
            // handed a theme derived from another library's components.
            const libraryTheme = adapter.name === runtime.themeName ? runtime.theme.library : undefined;
            return (
                <FamilyProvider
                    theme={adapter.name}
                    mode={mode}
                    reducedMotion={reducedMotion}
                    libraryTheme={libraryTheme}
                >
                    {inner}
                </FamilyProvider>
            );
        },
        children,
    );

    return <UIProvider value={runtime}>{scoped}</UIProvider>;
}

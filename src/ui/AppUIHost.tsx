import React from 'react';
import { UIProvider } from './ThemeProvider';
import type { UIRuntimeValue } from './ThemeProvider';
import { uiRegistry } from './registry';
import type { AppMaterialScopeProps, AppUIProviderProps } from './types';

/**
 * The single place the application mounts a component library.
 *
 * Three nodes, in this order:
 *
 *   AppUIHost                     picks one adapter for the resolved runtime
 *     └ Adapter.Provider            theme + motion scope for that library
 *       └ UIProvider                publishes the runtime to business pages
 *         └ Adapter.MaterialScope   native scene recorder (glass) or a plain View
 *           └ application routes
 *
 * The node types come from the adapter and are never written literally, so the
 * application has no import of either library at the root. Both adapters render
 * the same two layers in the same order, so switching theme swaps two component
 * types and leaves every route subtree untouched — the "glass core must be fixed
 * before any Provider mounts" rule still holds, because the native recorder's
 * position and `providerId` are stable.
 *
 * `UIProvider` must sit *above* `MaterialScope`: the glass scope is handed the
 * application's backdrop node, and that node reads the runtime (which wallpaper,
 * which scrim) while rendering. Publishing the runtime below the scope left it
 * unreachable and crashed the first frame after a cold start.
 */
export function AppUIHost({
    runtime,
    reducedMotion,
    providerId,
    settingsBenchCase,
    children,
}: {
    runtime: UIRuntimeValue;
    reducedMotion: boolean;
    providerId?: string;
    settingsBenchCase?: string;
    children: React.ReactNode;
}) {
    const adapter = uiRegistry[runtime.themeName];

    const providerProps: AppUIProviderProps = {
        theme: runtime.themeName,
        mode: runtime.dark ? 'dark' : 'light',
        reducedMotion,
        children: null,
    };
    const scopeProps: AppMaterialScopeProps = {
        providerId,
        settingsBenchCase,
        children: null,
    };

    const Provider = adapter.Provider;
    const MaterialScope = adapter.MaterialScope;

    return (
        <Provider {...providerProps}>
            <UIProvider value={runtime}>
                <MaterialScope {...scopeProps}>{children}</MaterialScope>
            </UIProvider>
        </Provider>
    );
}

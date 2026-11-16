import { useUIRuntime } from '@/src/ui/ThemeProvider';
import { uiAdapters } from '@/src/ui/registry';
import React from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * The per-route background scope.
 *
 * The application chooses *where* the scope sits — one per route, so the glass
 * recorder can freeze, take a one-shot and resume with the navigation
 * transition. The library chooses *what* the scope is.
 *
 * Every registered family's scope stays mounted, in a fixed order, and only the
 * `active` flag moves between them. That is what keeps a family switch from
 * tearing down the route:
 *
 *  - Resolving `uiRegistry[family].MaterialScope` at this position changes the
 *    *element type* here, and React destroys subtrees whose element type changes.
 *    Measured on device before this fix: `route-content unmount hyperos` followed
 *    immediately by `route-content mount liquidGlass`, i.e. the entire route tree
 *    was rebuilt on every switch.
 *  - Mounting only the active family is the same trap one level up.
 *
 * An inactive scope renders its children unchanged and records nothing, so the
 * always-mounted approach costs a passthrough component and no native work. Only
 * one family is active at a time, so there is still exactly one recorder.
 */
export function AppBackground({
    children,
    providerId,
    settingsBenchCase,
}: {
    children: ReactNode;
    providerId?: string;
    settingsBenchCase?: string;
}) {
    const { themeName } = useUIRuntime();
    const scoped = uiAdapters.reduce<ReactNode>(
        (inner, adapter) => {
            const FamilyScope = adapter.MaterialScope;
            return (
                <FamilyScope
                    providerId={providerId}
                    settingsBenchCase={settingsBenchCase}
                    active={adapter.name === themeName}
                >
                    {inner}
                </FamilyScope>
            );
        },
        children,
    );
    return <View style={styles.root}>{scoped}</View>;
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: 'transparent',
    },
});

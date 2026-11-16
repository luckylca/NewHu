import { useUIRuntime } from '@/src/ui/ThemeProvider';
import { uiRegistry } from '@/src/ui/registry';
import React from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * The per-route background scope.
 *
 * The application chooses *where* the scope sits — one per route, so the glass
 * recorder can freeze, take a one-shot and resume with the navigation
 * transition. The library chooses *what* the scope is: Liquid Glass mounts its
 * native material provider here, HyperOS renders a plain container.
 *
 * Nothing in this file names a library, so a route's background does not change
 * shape when the theme family changes.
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
    const MaterialScope = uiRegistry[themeName].MaterialScope;
    return (
        <View style={styles.root}>
            <MaterialScope providerId={providerId} settingsBenchCase={settingsBenchCase}>
                {children}
            </MaterialScope>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: 'transparent',
    },
});

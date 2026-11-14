/**
 * M0 isolation fixture — backdrop sampling vs. optics, held separately variable.
 *
 * Variants (identical content, identical scroll, identical build):
 *   A  plain View cards            + plain top bar      (no glass at all)
 *   B  local glass cards           + plain top bar      (no backdrop sampling)
 *   C  backdrop glass cards        + plain top bar      (real scene sampling)
 *   D  backdrop glass cards        + live glass top bar (two consumers)
 *   E  theme-default cards         + live glass top bar (current shipped behaviour)
 *
 * Nothing in this route is a product surface. It exists so the consumer count,
 * the backdrop record volume and the frame cadence can be attributed to a
 * single variable instead of to "the page feels slow".
 *
 * Deep link:
 *   /dev/glass-next-isolation?exp=C&cards=12&autoscroll=1
 */
import {
    GlassAppearanceProvider,
    GlassSurface,
    RouteGlassCaptureScope,
    RouteGlassCaptureSource,
    getLiquidGlassPerformanceStats,
    setLiquidGlassPerformanceTelemetryEnabled,
} from '@newhu/react-native-liquid-glass';
import type { GlassTokens } from '@newhu/react-native-liquid-glass';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/src/ui/theme';

type Variant = 'A' | 'B' | 'C' | 'D' | 'E';

const PALETTE = ['#2b6cb0', '#b83280', '#2f855a', '#c05621', '#553c9a', '#0f766e'];

function cardCopy(index: number) {
    return {
        title: `隔离样本 ${String(index + 1).padStart(2, '0')}`,
        body: '同一份内容、同一段滚动、同一份构建；只有采样策略不同。',
    };
}

export default function GlassNextIsolation() {
    const theme = useTheme();
    const params = useLocalSearchParams<{ exp?: string; cards?: string; autoscroll?: string; src?: string; t0?: string; t1?: string }>();
    const variant = (['A', 'B', 'C', 'D', 'E'] as const).includes((params.exp ?? '').toUpperCase() as Variant)
        ? (params.exp ?? 'C').toUpperCase() as Variant
        : 'C';
    const cardCount = Math.max(1, Math.min(60, Number(params.cards) || 12));
    const autoscroll = params.autoscroll === '1';
    // Scene source is an independent axis from the optics and from whether we
    // sample at all. `routeScene` includes the card's own children, so a card
    // with text inside samples its own glyphs; `themeBackdrop` samples the
    // wallpaper underneath the route instead.
    const sceneSource = params.src === 'theme' ? 'themeBackdrop' : 'routeScene';
    // Counters are cumulative and a cold start emits a burst of layout, font and
    // image work. Sampling at 1.5 s measured that burst, not the page. Default to
    // a settled window and let callers widen it.
    const t0 = Math.max(1000, Number(params.t0) || 5000);
    const t1 = Math.max(t0 + 500, Number(params.t1) || 8000);
    const { width: windowWidth } = useWindowDimensions();
    const scrollRef = useRef<ScrollView>(null);
    const [report, setReport] = useState<string>('collecting…');
    const [phase, setPhase] = useState<string>('idle');

    const tokens = useMemo<GlassTokens>(() => ({ ...theme.glass, enabled: true }), [theme.glass]);

    const cardSampling = variant === 'B' ? 'local' : variant === 'C' || variant === 'D' ? 'backdrop' : undefined;
    const topBarGlass = variant === 'D' || variant === 'E';
    const cardsAreGlass = variant !== 'A';

    const sample = useCallback(async (label: string) => {
        const stats = await getLiquidGlassPerformanceStats();
        if (!stats) {
            setReport('no telemetry module');
            return null;
        }
        const line = {
            label,
            uiFrameCount: stats.uiFrameCount,
            consumerDraw: stats.consumerDrawCount,
            effectBuild: stats.effectBuildCount,
            consumerPerFrame: Number((stats.uiFrameCount > 0 ? stats.consumerDrawCount / stats.uiFrameCount : 0).toFixed(2)),
            backdropCapture: stats.backdropCaptureCount,
            backdropRequest: stats.backdropRequestCount,
            captureSkippedNoIntersection: stats.captureSkippedNoIntersection,
            routeTraversal: stats.routeTreeTraversalCount,
            routeTraversalPerFrame: Number((stats.uiFrameCount > 0 ? stats.routeTreeTraversalCount / stats.uiFrameCount : 0).toFixed(2)),
            regionRecord: stats.regionRenderNodeRecordCount,
            regionReuse: stats.regionRenderNodeReuseCount,
            sourceReuse: stats.sourceRenderNodeReuseCount,
            displayRefreshRate: stats.displayRefreshRate,
        };
        // eslint-disable-next-line no-console
        console.log(`[GLASS_NEXT_ISO] ${JSON.stringify(line)}`);
        return line;
    }, []);

    useEffect(() => {
        setLiquidGlassPerformanceTelemetryEnabled(true);
    }, []);

    useEffect(() => {
        if (!autoscroll) return;
        let cancelled = false;
        let offset = 0;
        let step = 0;
        const timer = setInterval(async () => {
            if (cancelled) return;
            if (step === 10) {
                await sample('window-end');
            }
            if (step >= 80) {
                clearInterval(timer);
                setPhase('done');
                const final = await sample('final');
                if (final) setReport(JSON.stringify(final, null, 1));
                return;
            }
            offset += 24;
            scrollRef.current?.scrollTo({ y: offset, animated: false });
            step += 1;
            if (step === 1) {
                setPhase('scrolling');
                await sample('window-start');
            }
        }, 16);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [autoscroll, sample, t0, t1]);

    useEffect(() => {
        if (autoscroll) return;
        // Two samples one second apart: the delta is the real idle cost, which a
        // cumulative counter cannot show on its own.
        let cancelled = false;
        const timers: ReturnType<typeof setTimeout>[] = [];
        timers.push(setTimeout(() => { if (!cancelled) void sample('idle-t0'); }, t0));
        timers.push(setTimeout(async () => {
            if (cancelled) return;
            const stats = await sample('idle-t1');
            if (stats) setReport(JSON.stringify(stats, null, 1));
            setPhase('static');
        }, t1));
        return () => { cancelled = true; timers.forEach(clearTimeout); };
    }, [autoscroll, sample, t0, t1]);

    const topBar = topBarGlass ? (
        <GlassSurface
            variant="bar"
            positioning="inFlow"
            sampling="backdrop"
            samplingSource="routeScene"
            style={[styles.topBar, { width: windowWidth }]}
            contentStyle={styles.topBarContent}
        >
            <Text style={styles.topBarTitle}>Glass Next · {variant}</Text>
        </GlassSurface>
    ) : (
        <View style={[styles.topBar, styles.topBarPlain, { width: windowWidth }]}>
            <Text style={styles.topBarTitlePlain}>Glass Next · {variant}</Text>
        </View>
    );

    const cards = Array.from({ length: cardCount }, (_, index) => {
        const copy = cardCopy(index);
        const stripe = PALETTE[index % PALETTE.length];
        const body = (
            <View style={styles.cardBody}>
                <View style={[styles.stripe, { backgroundColor: stripe }]} />
                <View style={styles.cardText}>
                    <Text style={styles.cardTitle}>{copy.title}</Text>
                    <Text style={styles.cardSubtitle}>{copy.body}</Text>
                </View>
            </View>
        );
        if (!cardsAreGlass) {
            return (
                <View key={index} style={[styles.card, styles.cardPlain]}>
                    {body}
                </View>
            );
        }
        return (
            <GlassSurface
                key={index}
                variant="card"
                positioning="inFlow"
                sampling={cardSampling}
                samplingSource={sceneSource}
                style={styles.card}
                contentStyle={styles.cardBody}
            >
                {body}
            </GlassSurface>
        );
    });

    return (
        <GlassAppearanceProvider tokens={tokens} dark={theme.dark} reducedMotion={false}>
            <RouteGlassCaptureScope>
                <RouteGlassCaptureSource>
                    <View style={styles.root}>
                        {topBar}
                        <ScrollView
                            ref={scrollRef}
                            style={styles.scroll}
                            contentContainerStyle={styles.scrollContent}
                            scrollEventThrottle={16}
                        >
                            <Text testID="glass-next-iso-phase" style={styles.phase}>
                                {variant} · cards {cardCount} · {phase}
                            </Text>
                            {cards}
                        </ScrollView>
                        <View pointerEvents="none" style={styles.readout}>
                            <Text testID="glass-next-iso-report" style={styles.readoutText}>{report}</Text>
                        </View>
                    </View>
                </RouteGlassCaptureSource>
            </RouteGlassCaptureScope>
        </GlassAppearanceProvider>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#101827' },
    topBar: { height: 92, borderRadius: 0, justifyContent: 'flex-end' },
    topBarContent: { height: 92, justifyContent: 'flex-end', paddingBottom: 12, paddingHorizontal: 18 },
    topBarPlain: { backgroundColor: '#1b2537', justifyContent: 'flex-end', paddingBottom: 12, paddingHorizontal: 18 },
    topBarTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
    topBarTitlePlain: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
    scroll: { flex: 1 },
    scrollContent: { padding: 14, gap: 12, paddingBottom: 240 },
    phase: { color: '#8fa3bf', fontSize: 12, marginBottom: 4 },
    card: { width: '100%', height: 124, borderRadius: 20 },
    cardPlain: { backgroundColor: '#1e293b' },
    cardBody: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
    stripe: { width: 6, height: '62%', borderRadius: 3 },
    cardText: { flex: 1, gap: 4 },
    cardTitle: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
    cardSubtitle: { color: '#CBD5E1', fontSize: 12 },
    readout: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.62)', borderRadius: 10, padding: 8 },
    readoutText: { color: '#9AE6B4', fontSize: 9, fontFamily: 'monospace' },
});

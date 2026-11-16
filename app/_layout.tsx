// app/_layout.tsx
import { AppBackground } from '@/src/components/background/AppBackground';
import { GlobalNotificationHost } from '@/src/components/GlobalNotificationHost';
import { LaterReadFloatingBubble } from '@/src/components/LaterReadFloatingBubble';
import { AppUIHost, useUIRuntime, useUIRuntimeValue } from '@/src/ui';
import { getWallpaperBase } from '@/src/ui/theme';
import { useReducedMotionPreference } from '@/src/ui/motion';
import { navigationFonts } from '@/src/ui/navigationTheme';
import { hasCurrentRequiredConsent, useConsentStore } from '@/src/stores/useConsentStore';
import { useStoreHydrated } from '@/src/hooks/useStoreHydrated';
import { ThemeProvider as NavigationThemeProvider, useIsFocused, useNavigation, useRoute } from '@react-navigation/native'; // React Navigation 的导航主题
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import type { ReactNode } from 'react';
import { AppState, Platform, StatusBar, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initializeDatabase } from '@/src/db/database';
import { recoverRunningJobs } from '@/src/db/repositories/offlineCacheRepository';
import { startNetworkMonitoring } from '@/src/services/networkService';
import { syncOutbox } from '@/src/services/syncService';
import { useNetworkStore } from '@/src/stores/useNetworkStore';
import { useUserStore } from '@/src/stores/useUserStore';
import { recoverSyncingActions } from '@/src/db/repositories/outboxRepository';
import { getApiInstance } from '@/src/api/ZhihuApi';
import { resolveAdapter } from '@/src/ui/registry';

type RouteTransitionNavigation = {
	isFocused: () => boolean;
	addListener: (
		event: 'transitionStart' | 'transitionEnd' | 'focus' | 'blur',
		listener: (value: { data?: { closing?: boolean } }) => void,
	) => () => void;
};

function RouteGlassScene({ children }: { children: ReactNode }) {
	const navigation = useNavigation() as RouteTransitionNavigation;
	const route = useRoute();
	const providerId = React.useId();
	const openingTransition = React.useRef(false);
	// Route-transition capture is a renderer capability. A family with no
	// recorder has none, and then there is nothing to drive.
	const routeControl = useUIRuntime().optical?.route;

	React.useEffect(() => {
		if (!routeControl) return;
		const unsubscribeStart = navigation.addListener('transitionStart', (event) => {
			const focused = navigation.isFocused();
			if (event.data?.closing) {
				openingTransition.current = false;
				if (focused) routeControl.freeze(providerId);
			} else if (focused) {
				openingTransition.current = true;
				routeControl.oneShot(providerId);
			} else {
				routeControl.freeze(providerId);
			}
		});
		const unsubscribeEnd = navigation.addListener('transitionEnd', (event) => {
			const focused = navigation.isFocused();
			if (!event.data?.closing && focused) {
				openingTransition.current = false;
				routeControl.resume(providerId);
			}
		});
		const unsubscribeFocus = navigation.addListener('focus', () => {
			if (navigation.isFocused() && !openingTransition.current) routeControl.resume(providerId);
		});
		const unsubscribeBlur = navigation.addListener('blur', () => routeControl.freeze(providerId));
		return () => {
			unsubscribeStart();
			unsubscribeEnd();
			unsubscribeFocus();
			unsubscribeBlur();
		};
	}, [navigation, providerId, routeControl]);

	const routeParams = route.params as { settingsBenchCase?: string } | undefined;
	return (
		<AppBackground providerId={providerId} settingsBenchCase={routeParams?.settingsBenchCase}>
			{children}
			<FocusedRouteExtras />
		</AppBackground>
	);
}

function FocusedRouteExtras() {
	const focused = useIsFocused();
	if (!focused) return null;
	return <><GlobalNotificationHost /><LaterReadFloatingBubble /></>;
}

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 180, fade: true });

// Pick the Android glass engine before any route/provider mounts. Switching
// theme families must not swap the native surface component tree at runtime.
// The engine belongs to the optical family, so ask its adapter for it.
if (Platform.OS === 'android') resolveAdapter('liquidGlass').optical?.route.setEngine('core');

export default function RootLayout() {
	// The runtime is resolved before the provider tree so the root itself can
	// pick the appearance, the route base colour and the native engine.
	const uiRuntime = useUIRuntimeValue();
	const uiTheme = uiRuntime.theme;
	const reducedMotion = useReducedMotionPreference();
	React.useLayoutEffect(() => {
		if (Platform.OS !== 'android') {
			uiRuntime.adapter.optical?.route.setEngine(uiTheme.name === 'liquidGlass' ? 'core' : 'legacy');
		}
	}, [uiRuntime.adapter, uiTheme.name]);
	const networkStatus = useNetworkStore((state) => state.status);
	const consentHydrated = useStoreHydrated(useConsentStore);
	const userHydrated = useStoreHydrated(useUserStore);
	const cookies = useUserStore((state) => state.cookies);
	const [databaseReady, setDatabaseReady] = React.useState(false);
	const consent = useConsentStore();
	const persistedConsentReady = consentHydrated && hasCurrentRequiredConsent(consent);
	const consentReady = persistedConsentReady;
	const splashHidden = React.useRef(false);
	// Stack cards are route boundaries: keep them opaque while the route scene
	// draws its own theme backdrop above this base color. The base colour is
	// application presentation, so it does not come from a component library.
	const routeBaseColor = getWallpaperBase(uiTheme.dark);
	const renderRouteScene = React.useCallback(({ children }: { children: ReactNode }) => (
		<RouteGlassScene>{children}</RouteGlassScene>
	), []);

	useEffect(() => {
		void initializeDatabase().then(async () => {
			await Promise.all([recoverRunningJobs(), recoverSyncingActions()]);
			setDatabaseReady(true);
		}).catch((error) => {
			console.error('离线数据库初始化失败', error);
		});
		return startNetworkMonitoring();
	}, []);

	useEffect(() => {
		if (databaseReady && userHydrated && cookies && networkStatus === 'online') void syncOutbox({ silent: true });
	}, [cookies, databaseReady, networkStatus, userHydrated]);

	useEffect(() => {
		const subscription = AppState.addEventListener('change', (state) => {
			if (state === 'active' && databaseReady && userHydrated && cookies && networkStatus === 'online') void syncOutbox({ silent: true });
		});
		return () => subscription.remove();
	}, [cookies, databaseReady, networkStatus, userHydrated]);
	// Navigation chrome reads the application's semantic roles, not a library's
	// full token tree, so the stack looks the same under either family.
	const navigationTheme = {
		dark: uiTheme.dark,
		colors: {
			primary: uiTheme.colors.primary,
			background: uiTheme.colors.background,
			card: uiTheme.colors.surfaceContainer,
			text: uiTheme.colors.onBackground,
			border: uiTheme.colors.divider,
			notification: uiTheme.colors.primary,
		},
		fonts: navigationFonts,
	};

	const handleRootLayout = React.useCallback(() => {
		if (!consentHydrated || !userHydrated || splashHidden.current) return;
		splashHidden.current = true;
		void SplashScreen.hideAsync();
	}, [consentHydrated, userHydrated]);

	// Do not mount business routes until the persisted user session is hydrated.
	// Detail routes call the shared API client in passive effects, so initializing
	// it synchronously here guarantees cold-start deep links cannot race ahead.
	if (!consentHydrated || !userHydrated) return null;
	if (cookies) getApiInstance(cookies);

	return (
		<GestureHandlerRootView style={{ flex: 1 }} onLayout={handleRootLayout}>
			<SafeAreaProvider>
				<AppUIHost runtime={uiRuntime} reducedMotion={reducedMotion}>
							<View style={{ flex: 1, backgroundColor: routeBaseColor }}>
								<NavigationThemeProvider value={navigationTheme}>
							<StatusBar
								barStyle={uiTheme.dark ? 'light-content' : 'dark-content'}
								backgroundColor="transparent"
								translucent
							/>
								<Stack
									screenLayout={renderRouteScene}
									screenOptions={{
									contentStyle: { backgroundColor: routeBaseColor },
									headerShown: false,
									animation: reducedMotion ? 'fade' : 'slide_from_right',
									presentation: 'card',
									freezeOnBlur: true,
								}}
							>
								<Stack.Protected guard={!consentReady}>
									<Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
								</Stack.Protected>
								<Stack.Screen name="legal" options={{ title: '协议' }} />
								<Stack.Protected guard={consentReady}>
								<Stack.Screen name="(tabs)" />
								<Stack.Screen name="settings" options={{ title: '设置' }} />
								<Stack.Screen name="ai-analysis-settings" options={{ title: 'AI 分析' }} />
								<Stack.Screen name="privacy-personalization" options={{ title: '隐私与个性化' }} />
								<Stack.Screen name="product-v1" options={{ title: 'Native512 推荐' }} />
								<Stack.Screen name="offline-cache" options={{ title: '离线缓存' }} />
								<Stack.Screen name="storage-management" options={{ title: '存储管理' }} />
								<Stack.Screen name="about" options={{ title: '关于 NewHU' }} />
								<Stack.Screen name="animationSettings" options={{ title: '动画设置' }} />
								<Stack.Screen name="devmode" options={{ title: '开发者模式' }} />
								<Stack.Screen name="like" options={{ title: '收藏列表' }} />
								<Stack.Screen name="like/[id]" options={{ title: '收藏内容' }} />
								<Stack.Screen name="history" options={{ title: '浏览历史' }} />
								<Stack.Screen name="later-read" options={{ title: '稍后阅读' }} />
								<Stack.Screen name="knowledge-cards" options={{ title: '知识卡片' }} />
								<Stack.Screen name="drafts" options={{ title: '草稿箱' }} />
								<Stack.Screen name="webview" options={{ title: '登录' }} />
								<Stack.Screen name="search" options={{ title: '搜索' }} />
								<Stack.Screen name="userinfo" options={{ title: '用户信息' }} />
								<Stack.Screen name="item/[type]/[id]" options={{ title: '详情' }} />
				<Stack.Screen name="copy/[type]/[id]" options={{ title: '复制内容' }} />
				<Stack.Screen name="select-text/[type]/[id]" options={{ title: '划线与笔记' }} />
								<Stack.Screen name="people" options={{ title: '人物信息' }} />
								<Stack.Screen name="question" options={{ title: '问题详情' }} />
								<Stack.Screen name="dev/design-system" options={{ title: 'UI Showcase' }} />
								<Stack.Screen name="dev/performance-benchmark" options={{ title: 'Hyper UI Performance Benchmark' }} />
								<Stack.Screen name="dev/local-glass-benchmark" options={{ title: 'Local Glass Performance Benchmark' }} />
								<Stack.Screen name="dev/glass-lens" options={{ title: 'Glass Lens Debug' }} />
								<Stack.Screen name="dev/glass-reference-parity" options={{ title: 'Glass Reference Parity Fixture' }} />
								<Stack.Screen name="dev/hyper-glow" options={{ title: '动态柔光预览' }} />
								</Stack.Protected>
								</Stack>
							</NavigationThemeProvider>
							</View>
				</AppUIHost>
			</SafeAreaProvider>
		</GestureHandlerRootView>
	);
}

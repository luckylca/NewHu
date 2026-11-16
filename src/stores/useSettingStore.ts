// src/stores/useSettingStore.ts
// 这里面放的是设置相关的信息，比如自动播放，快进倍速，选中的频道ID等
import { createSecureZustandStorage } from '@/src/services/secureZustandStorage';
import type { AiTextDetectionSensitivity } from '@/src/services/aiTextDetectorCore';
import type { AppThemeName } from '@/src/ui/types';
import { normalizeThemeName } from '@/src/ui/themeFamilies';
import type { WallpaperBlurLevel } from '@/src/ui/theme/wallpaper';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export function migrateWallpaperBlurLevel(saved: unknown, legacy: unknown): WallpaperBlurLevel {
    if (saved === 'off' || saved === 'low' || saved === 'medium' || saved === 'high') return saved;
    if (legacy === 0) return 'off';
    if (typeof legacy === 'number' && legacy <= 15) return 'low';
    if (typeof legacy === 'number' && legacy > 35) return 'high';
    return 'medium';
}

interface SettingState {
    themeName: AppThemeName;
    setThemeName: (themeName: AppThemeName) => void;
    followSystemTheme: boolean;
    setFollowSystemTheme: (follow: boolean) => void;
    isDarkMode: boolean;
    setDarkMode: (isDark: boolean) => void;

    wallpaperUri: string | null;
    setWallpaperUri: (uri: string | null) => void;
    wallpaperBlurLevel: WallpaperBlurLevel;
    setWallpaperBlurLevel: (level: WallpaperBlurLevel) => void;

    disableAnimations: boolean; // 是否关闭动画
    setDisableAnimations: (disabled: boolean) => void; // 设置是否关闭动画
    commentDrawerAnimation: boolean;
    setCommentDrawerAnimation: (enabled: boolean) => void;

    cookie: string; // 自定义 cookie
    setCookie: (cookie: string) => void; // 设置 cookie

    isAds: boolean; // 是否开启广告过滤
    isPaid: boolean; // 是否开启付费内容过滤
    setAds: (enabled: boolean) => void;
    setPaid: (enabled: boolean) => void;
    deduplicateFeed: boolean; // 是否剔除已经推送过的文章和回答
    setDeduplicateFeed: (enabled: boolean) => void;
    browseAndSaveOfflineEnabled: boolean;
    setBrowseAndSaveOfflineEnabled: (enabled: boolean) => void;
    browseAndSaveWithImages: boolean;
    setBrowseAndSaveWithImages: (enabled: boolean) => void;
    aiTextDetectionEnabled: boolean;
    setAiTextDetectionEnabled: (enabled: boolean) => void;
    aiTextDetectionSensitivity: AiTextDetectionSensitivity;
    setAiTextDetectionSensitivity: (sensitivity: AiTextDetectionSensitivity) => void;

    mode: 'normal' | 'card' | 'waterfall';
    setMode: (mode: 'normal' | 'card' | 'waterfall') => void; // 设置模式的函数
}

export const useSettingStore = create<SettingState>()(
    persist(
        (set) => ({

            // 主题设置
            themeName: 'hyperos',
            setThemeName: (themeName) => set({ themeName }),
            followSystemTheme: false,
            setFollowSystemTheme: (follow) => set({ followSystemTheme: follow }),
            isDarkMode: false, // 默认不是暗黑模式
            setDarkMode: (isDark) => set({ isDarkMode: isDark }),
            wallpaperUri: null,
            setWallpaperUri: (uri) => set({ wallpaperUri: uri }),
            wallpaperBlurLevel: 'medium',
            setWallpaperBlurLevel: (level) => set({ wallpaperBlurLevel: level }),
            disableAnimations: false,
            setDisableAnimations: (disabled) => set({ disableAnimations: disabled }),
            commentDrawerAnimation: true,
            setCommentDrawerAnimation: (enabled) => set({ commentDrawerAnimation: enabled }),

            cookie: '',
            setCookie: (cookie) => set({ cookie }),

            isAds: true,
            isPaid: true,
            setAds: (enabled) => set({ isAds: enabled }),
            setPaid: (enabled) => set({ isPaid: enabled }),
            deduplicateFeed: true,
            setDeduplicateFeed: (enabled) => set({ deduplicateFeed: enabled }),
            browseAndSaveOfflineEnabled: false,
            setBrowseAndSaveOfflineEnabled: (enabled) => set({ browseAndSaveOfflineEnabled: enabled }),
            browseAndSaveWithImages: true,
            setBrowseAndSaveWithImages: (enabled) => set({ browseAndSaveWithImages: enabled }),
            aiTextDetectionEnabled: false,
            setAiTextDetectionEnabled: (enabled) => set({ aiTextDetectionEnabled: enabled }),
            // 新安装默认使用模型报告建议的平衡 operating point；
            // 从旧版本迁移时仍保留原先的保守阈值行为。
            aiTextDetectionSensitivity: 'balanced',
            setAiTextDetectionSensitivity: (sensitivity) => set({ aiTextDetectionSensitivity: sensitivity }),

            mode: 'normal', // 默认模式
            setMode: (mode) => set({ mode }),

        }),
        {
            name: 'setting-store',
            storage: createJSONStorage(() => createSecureZustandStorage('setting-store', 'cookie', 'newhu.zhihu.debug-cookie')),
            version: 7,
            migrate: (persistedState) => {
                const stored = (persistedState ?? {}) as Record<string, unknown>;
                const wallpaperBlurLevel = migrateWallpaperBlurLevel(stored.wallpaperBlurLevel, stored.wallpaperBlur);
                const migrated = { ...stored };
                delete migrated.wallpaperBlur;
                delete migrated.wallpaperColor;
                delete migrated.wallpaperOpacity;
                delete migrated.useMonetText;
                delete migrated.downloadDirectoryUri;
                migrated.aiTextDetectionEnabled = stored.aiTextDetectionEnabled === true;
                // v7 removed the ColorOS family. An install that still has it
                // falls back to HyperOS; anything else unknown does too, so a
                // hand-edited or partially written record can never reach the
                // theme registry with no entry.
                migrated.themeName = normalizeThemeName(stored.themeName);
                migrated.aiTextDetectionSensitivity =
                    stored.aiTextDetectionSensitivity === 'balanced' || stored.aiTextDetectionSensitivity === 'sensitive'
                        ? stored.aiTextDetectionSensitivity
                        : 'conservative';
                migrated.browseAndSaveOfflineEnabled = stored.browseAndSaveOfflineEnabled === true;
                migrated.browseAndSaveWithImages = stored.browseAndSaveWithImages !== false;
                return { ...migrated, wallpaperBlurLevel } as unknown as SettingState;
            },
            // Current-version records are not run through `migrate`, so an
            // unsupported family written by hand or by a downgrade must be
            // normalised on hydrate as well.
            onRehydrateStorage: () => (state) => {
                if (state && state.themeName !== 'hyperos' && state.themeName !== 'liquidGlass') {
                    state.setThemeName('hyperos');
                }
            },
            // 所有设置字段都是可序列化的，整体持久化即可
        }
    )
);

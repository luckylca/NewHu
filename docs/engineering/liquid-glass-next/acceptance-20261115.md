# Liquid Glass Next — Release 验收（2026-11-15）

## 环境

| 项 | 值 |
|---|---|
| 设备 | 23117RK66C（Redmi K70 Pro），`adb` 序列号 `9ea3b4d2` |
| Android | 16 / SDK 36，1440×3200 @560dpi，RN 逻辑 1224×2912 |
| 刷新率模式 | modeId 2（120Hz），`appVsyncOff 1000000`，`presDeadline 11333333` |
| 构建 | Release，`assembleRelease -PreactNativeArchitectures=arm64-v8a` |
| APK SHA-256 | `03f4fb3a2bf59490de1b3594617bf2cc144946afe6f7f252216efd5ff2d0375a` |
| Git HEAD | `ea66e83`（工作区含未提交文档改动） |
| 测量脚本 | `scripts/performance/run-page-frame-timeline.sh PAGE OUT_DIR` |

指标定义：FrameTimeline 相邻 present 的 `ts` 差值（同一 App 手势窗口内），阈值 12.5ms
（120Hz 的 8.33ms 含一档余量）。**必须过滤到手势窗口**：空闲帧会掉到 60Hz，把 p50 伪装成 16ms。

## 结果

| 页面 | 帧数 | p50 | p95 | 超预算 | 证据目录 |
|---|---|---|---|---|---|
| Home | 747 | 8.33ms | 8.81ms | 2.7% | `.perf-runs/liquid-glass-next/parity/perf-snap-t2/` |
| Settings | 715 | 8.33ms | 8.68ms | 0.8% | `.perf-runs/liquid-glass-next/regress/settings/` |
| StorageManagement | 830 | 8.32ms | 8.71ms | 1.0% | `.perf-runs/liquid-glass-next/regress/storage-management/` |
| ThemeSet | 603 | 8.33ms | 8.70ms | 0.0% | `.perf-runs/liquid-glass-next/regress/themeSet/` |
| Question | 791 | 8.32ms | 8.66ms | 0.1% | `.perf-runs/liquid-glass-next/regress/question/` |

所有页面 p50 都在 8.32–8.33ms，即稳定落在 120Hz 的显示周期上。

Question 使用真实题目 `id=19550517` 测量（脚本要求 `BENCHMARK_QUERY`）。

## 当前配置（这组数字对应什么）

- 卡片：`sampling="local"`（背景是静态壁纸，实时采样对它无贡献，却是主要成本）；
- 搜索栏：逐面渲染（单面场景的 pass 会把自身内容采样两次，出现重影，故 `MIN_SHAPES = 2`）；
- tab bar：单 pass 合成（外壳 + 选中镜头）。
- 参考光学（`referenceParity`）在所有路径上都是同一份 AGSL，没有近似替代。

## 视觉证据

`after.png`（各页 run 目录内）为本轮截屏：ThemeSet 主题卡与开关、StorageManagement 环形图与
离线列表、Settings 分组、Question 正文均正常，无接缝、无重影、无残留亮带。

## 尚未验收的部分（不得当作已通过）

1. ~~逐像素 A/B~~ **已完成**：静态夹具上玻璃 ROI MAE **0.0**、SSIM **1.0**（同材质与不同材质两种）。
   过程与边界见 `harness-guide.md` 的「逐像素 A/B 机制」。仍未覆盖交互按压态、滚动动态采样、
   `themeBackdrop` 来源；「共用最大模糊半径」的限制在本次材料组合下未产生可见差异。
2. **ThemeSet 顶栏动态折射**：已复核 —— 向上滑动后顶栏内可看到被折射的下方正文
   （「外观」「跟随系统」透过玻璃），功能满足。但**标题对比度偏低**：`主题设置` 是灰字浮在
   亮玻璃上，证据 `.perf-runs/liquid-glass-next/regress/themeSet-topbar.png`。
   这是视觉质量问题，尚未修复。
3. **物理手感**：全部为 ADB 合成手势，不代表真实手指触感。
4. 六形状原生视觉对照仍被 HyperOS `INSTALL_FAILED_USER_RESTRICTED` 挡住。

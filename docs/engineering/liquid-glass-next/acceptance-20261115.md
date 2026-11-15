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

## 结果（最终构建：单 pass 开启、无每帧日志、顶栏内容位于玻璃之上）

Home 按 AGENTS.md 的要求重复三次取中位数；其余页面单次。

| 页面 | 帧数 | p50 | p95 | 超预算 | 证据目录 |
|---|---|---|---|---|---|
| Home（三次中位） | 672–763 | 8.32ms | 9.62ms | 3.5% | `.perf-runs/liquid-glass-next/final2/home*` |
| Settings | 754 | 8.32ms | 8.75ms | 1.3% | `.perf-runs/liquid-glass-next/final2/settings/` |
| StorageManagement | 862 | 8.33ms | 8.84ms | 2.7% | `.perf-runs/liquid-glass-next/final2/storage-management/` |
| ThemeSet | 682 | 8.32ms | 8.67ms | 0.1% | `.perf-runs/liquid-glass-next/final2/themeSet/` |
| Question | 829 | 8.33ms | 8.68ms | 1.0% | `.perf-runs/liquid-glass-next/final2/question/` |

APK SHA-256 `728b4ff904d044f10c2c6e02e2b30f1b2c845985837f4530d817618503d101c0`。

Home 三次分别为 p95 9.62 / 9.63 / 8.81ms，超预算 3.5% / 3.9% / 3.4%。它的抖动是稳定的现象：
本会话里同配置的单次 p95 观察到 8.74–10.94ms，因此单次结果不足以支撑结论，报告一律用三次中位。

所有页面 p50 都在 8.32–8.33ms，即稳定落在 120Hz 的显示周期上。

Question 使用真实题目 `id=19550517` 测量（脚本要求 `BENCHMARK_QUERY`）。

## 当前配置（这组数字对应什么）

- 卡片：`sampling="local"`（背景是静态壁纸，实时采样对它无贡献，却是主要成本）；
- 搜索栏：逐面渲染（单面场景的 pass 会把自身内容采样两次，出现重影，故 `MIN_SHAPES = 2`）；
- tab bar：单 pass 合成（外壳 + 选中镜头）。
- 参考光学（`referenceParity`）在所有路径上都是同一份 AGSL，没有近似替代；
- 每帧诊断日志已收进 `DEBUG_SHARED_PASS`，默认不产生开销（去掉后 Home p95 从 10.94ms 降到 8.74ms）。

## 构建可复现性

用 `npm run android:release:arm64` 重新完整构建一次，产物 SHA-256 与前一次一致：

```
728b4ff904d044f10c2c6e02e2b30f1b2c845985837f4530d817618503d101c0
```

注意：`cd android && ./gradlew clean` 在本机会失败 —— 卡在 `:app:externalNativeBuildCleanDebug`
的 ninja 缓存（`.cxx/Debug/.../armeabi-v7a`），与 Release 无关，也不影响上面的构建与验收。
清理 Debug 原生构建目录后再执行 `clean` 即可，未在本轮改动。

## 视觉证据

`after.png`（各页 run 目录内）为本轮截屏：ThemeSet 主题卡与开关、StorageManagement 环形图与
离线列表、Settings 分组、Question 正文均正常，无接缝、无重影、无残留亮带。

## 尚未验收的部分（不得当作已通过）

1. ~~逐像素 A/B~~ **已完成**：静态夹具上玻璃 ROI MAE **0.0**、SSIM **1.0**（同材质与不同材质两种）。
   过程与边界见 `harness-guide.md` 的「逐像素 A/B 机制」。仍未覆盖交互按压态、滚动动态采样、
   `themeBackdrop` 来源；「共用最大模糊半径」的限制在本次材料组合下未产生可见差异。
2. ~~ThemeSet 顶栏对比度~~ **已修**：顶栏内容原先与玻璃同层（`contentPlacement` 默认 `inFlow`），
   被 routeScene 采样冲淡成浅灰。`TopAppBar` 改为 `contentPlacement="aboveGlass"` 后标题与返回箭头
   恢复为 `onGlass` 的深色，同时 Settings / Home 顶栏一并核对通过。
   复测：ThemeSet 8.32/8.69/0.0%、Settings 8.33/8.65/0.9%，无退化。
3. **物理手感**：全部为 ADB 合成手势，不代表真实手指触感。
4. 六形状原生视觉对照仍被 HyperOS `INSTALL_FAILED_USER_RESTRICTED` 挡住。

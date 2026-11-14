# Liquid Glass Next — M0 基线（2026-11-15）

本文件只记录**实测与已核对事实**。任何未在本机跑过、未在设备上看过的结论都必须标为“未验证”。

## 1. 工作区

| 项 | 值 |
|---|---|
| 工作目录 | `/Users/lucky/Desktop/project/web/rn/NewHu` |
| 分支 | `work/liquid-glass-reference-parity` |
| HEAD | `4a56746 chore: make native patching idempotent and clear lint debt` |
| 未提交改动 | 32 个已跟踪文件 + 1 个未跟踪文件（`docs/engineering/liquid-glass-performance-takeover-20261016.md`） |
| 其他 worktree | `NewHu-LiquidGlass-Rebuild` @ `88975ea`（分支 `work/liquid-glass-rebuild`，V2 重置线）；`/private/tmp/newhu-54b293c`（`prunable`，路径已不存在） |

### 未提交成果的保护

接管前已对现有未提交工作做双份保护，均未改动工作树：

- `git diff` 全量补丁：`.perf-runs/liquid-glass-next/m0/uncommitted-tracked.patch`（2887 行）
- `git stash create "m0 backstop 2026-10-19"` → `0087c8873999531b88fed0008b109ee83b414481`（游离提交，可 `git stash apply` / `git show` 取回）
- 未跟踪文件清单：`.perf-runs/liquid-glass-next/m0/untracked-list.txt`

全程未执行 `git reset --hard`、`git clean`、`git checkout --`、`git stash drop`，未删除任何实验代码或模块。

## 2. 设备

| 项 | 值 |
|---|---|
| 序列号 | `9ea3b4d2` |
| 型号 | `23117RK66C`（Redmi K70 Pro） |
| Android | 16（SDK 36） |
| 物理分辨率 | 1440 × 3200 |
| **当前 override 分辨率** | **1224 × 2912** |
| 物理密度 / override 密度 | 560 / **520** |
| 刷新率 | 激活 modeId 2 = 120.00001Hz，支持 60 / 90 / 120 |
| 温控 | Thermal Status 0（此刻），电池 26.2℃ |
| 屏锁 | 系统息屏 600000ms；**已临时设为 1800000ms 并 `svc power stayon true`，收尾时还原** |

注意：override 分辨率与密度意味着**所有 dp→px 计算与历史 1440×3200 报告不能直接比较**。任何跨报告的像素指标必须重新采集。

设备上另装有 `com.anonymous.NewHu.liquidglassrebuild`（V2 重置线的隔离 Debug 包），与本次验收无关，未触碰。

## 3. APK 一致性

| 来源 | SHA-256 | 时间 |
|---|---|---|
| 本地 `android/app/build/outputs/apk/release/app-release.apk` | `18621940ba5a00162bea189e7276fcaebd3f9144a3cca799a0201aac6eb29372` | 2026-10-19 15:45 |
| 设备 `/data/app/.../base.apk` | `8a57504a5730a4b6d71a81ed82b17039e921ff7f986f9fe255a11deea42c50a3` | lastUpdateTime 2026-10-17 05:11 |

**不一致。** `liquid-glass-reference-parity.md:106-108` 声称两者都等于 `18621940…`，当前设备已经不是那个构建。设备上那个 APK 内含 `com.newhu.liquidglass.*` 旧引擎类（`ExpoGlassCoreModule`、`LiquidGlassPerfTelemetry`），不是 V2 包，但来源无法从产物反推。

结论：**在本轮安装自己的构建之前，设备上的任何历史截图/帧数据都不能作为本次基线。**

## 4. 已核实的代码事实

### 4.1 `referenceParity` 仍然强制覆盖 `sampling="local"`

修复前 `project/react-native-liquid-glass/src/GlassSurface.tsx:682-683`：

```ts
const referenceParity = themeMaterial?.opticsModel === 'referenceParity';
const resolvedSampling = referenceParity ? 'backdrop' : sampling ?? renderMode ?? (resolvedPositioning === 'floating' ? 'backdrop' : 'local');
```

三元的第一分支无条件生效，`sampling` 参数根本到不了。

与之冲突的两处：

- `project/react-native-hyper-ui/src/primitives/Surface.tsx:90` 明确传 `sampling="local"`，文件头注释还写着“Material and interaction are independent”。
- `GlassSurface.tsx:595` 的 prop 文档写着 “Backdrop sampling is explicitly opt-in.”

`project/react-native-hyper-ui/src/theme/liquidGlass.ts` 的 18 个材质全部 `opticsModel: 'referenceParity'`（第 90–138 行），因此**每一个走 `Surface material="glass"` 的卡片、分组、列表项都被升级成真实背景采样的 Consumer**，Local 路径不可达。

### 4.2 改动（本轮已落盘）

`GlassSurface.tsx`：采样与光学解耦，显式 `sampling` 永远优先，`opticsModel` 只提供缺省值。

`Surface.tsx`：新增 `sampling?: 'local' | 'backdrop'` prop（默认 `local`，即恢复文件原有声明意图），透传给 `GlassSurface`。

这使 A–E 隔离实验的每个变体都能用同一份代码、同一个 APK 表达，无需切换构建。

### 4.3 渲染链路

完整的一帧追踪见 [`native-render-chain.md`](./native-render-chain.md)（含 `file.kt:LINE` 引用）。要点：

- `updateSurface(...)` 不触发帧，只发布 JS 注册表快照；帧由 `host.invalidate()` → `GlassViewController.kt:1007` 拉起。
- `oneShotPassThrough` 模式下一个录制帧会**遍历视图树两次**：`dispatchBackdropContent`（录制到 RenderNode）与 `dispatchPassThroughScreenTree`（真实 canvas）都是 `super.dispatchDraw`。遥测里 `routeTreeTraversalCount / uiFrameCount ≈ 2`。
- 模糊 RenderNode 缓存**只按半径**（`BackdropRecorder.kt:248`）分桶，仅 `{2, 8, 16}dp`（±0.01dp）能共享；其他半径的每个 Consumer 各自做一次完整模糊。缓存的只有 DisplayList + RenderEffect，**没有任何 GPU 纹理/Image 缓存**。
- 单个 Consumer 每帧 3–7 次全屏四边形 AGSL 执行；开启色散时每像素 7 次背景读取（`ReferenceParityGlassShader.kt:330-339`），模糊盘 16 tap/px。

## 5. 待验证假设（尚未测量，不得当作结论）

1. 强制 backdrop 是本轮的首要性能根因——尚未用 A/B 数字证实。
2. 共享模糊 RenderNode 是否真的只做一次 GPU 离屏处理——尚未证实。
3. `currentVerticalScrollOffsetY()` 取 DFS 第一个 ScrollView，未必是真正滚动的那个——代码事实成立，实际影响未测。
4. 双次视图树遍历的实际 UI 线程占比——未测。

## 6. 工具链与构建

| 项 | 值 |
|---|---|
| Node | `~/.local/bin/node` |
| Java | Temurin 21.0.11 |
| Android SDK | `/Users/lucky/Library/Android/sdk` |
| ADB | 37.0.2 |

构建期间遇到的问题与处理：

- Gradle 需要写 `~/.gradle`，工作区沙箱下失败（`gradle-8.14.3-bin.zip.lck: Operation not permitted`）。
- 默认参数（daemon + `org.gradle.parallel=true` + 3 个 `includeBuild`）两次都静止在 `:app:writeReleaseSigningConfigVersions` 之后，daemon worker 卡在 `DefaultBuildControllers.awaitCompletion`，R8 从不开始。
- 改用 `--max-workers=1 -Dorg.gradle.parallel=false` 后越过该点，构建继续。

这是**本机构建环境的真实阻塞**，已记录；它不影响代码本身。

## 7. 保活

`scripts/tools/keep-device-awake.sh`：每 60 秒检查 `mWakefulness`，仅在息屏时发 `KEYCODE_WAKEUP` + `wm dismiss-keyguard`，不发任何触摸事件，因此不会误触界面。日志在 `.perf-runs/keep-awake.log`。

设备是 AC 供电，`svc power stayon usb` 不生效，已改为 `stayon true`（15，含 AC/USB/Wireless），并在收尾时还原 `screen_off_timeout=600000`。

# Liquid Glass Next — STATUS

> 每轮更新。本文件是恢复上下文的第一入口；细节在 baseline / architecture / reference-optics / native-render-chain / harness-guide。

## 当前阶段

M0（工程接管与真实基线）—— 隔离实验已出数，视觉缺陷已定位，尚未开始 M1 原生原型。

## 代码状态

| 项 | 值 |
|---|---|
| 分支 | `work/liquid-glass-reference-parity` |
| HEAD | `4a56746`（未提交改动仍在工作树中） |
| 本轮新增未提交 | `GlassSurface.tsx`、`Surface.tsx`、`ExpoGlassCoreModule.kt`、`app/dev/glass-next-isolation.tsx`、`scripts/performance/glass-next-isolation-run.sh`、`scripts/tools/keep-device-awake.sh`、`docs/engineering/liquid-glass-next/*` |
| 原始未提交成果 | 仍完整保留；补丁与游离提交见 `baseline.md` §1 |

## 本轮完成

1. **保护既有成果**：全量补丁 + `git stash create` 快照，未触碰工作树内容。
2. **设备与产物核对**：确认 K70 Pro / Android 16 / 1224×2912 override / 120Hz；发现设备 APK 与本地 APK 哈希不一致，历史验收结论不能沿用。
3. **采样与光学解耦**（`GlassSurface.tsx`）：显式 `sampling` 永远优先，`opticsModel` 只提供缺省。
4. **Hyper UI `Surface` 暴露 `sampling`**：默认 `local`，恢复文件原有声明意图。
5. **Release 遥测开关**（`ExpoGlassCoreModule.kt`）：`isDebuggable` 曾让 Release 计数器永远为 0，现支持 `settings put global newhu_glass_telemetry 1` 显式开启。
6. **隔离夹具**（`app/dev/glass-next-isolation.tsx`）：A–E 五变体 + 场景源轴，同一 APK 内完成对照。
7. **驱动脚本**（`glass-next-isolation-run.sh`）：冷启动、`shlex` 转义深链接、`dat=` 回读校验。
8. **保活脚本**（`keep-device-awake.sh`）：60 秒轮询，只发非触摸按键。

## 实测结果

APK `9e66f2dbab88d0a85b45710a8dc6ba1703e6464f8894767209fe54d3e650d61e`（t0/t1 采样版另一次构建）已安装并与本地哈希一致。
夹具 `?exp=`，`cards=12`，冷启动，K70 Pro Release。

### 静止页面：零重绘

同一次运行里取 t0=5s、t1=8s 两个累计快照，两者**完全相同**：

| 变体 | consumerDraw @t0 | @t1 | effectBuild @t0 | @t1 |
|---|---|---|---|---|
| C routeScene | 204 | 204 | 48 | 48 |
| D routeScene + 玻璃顶栏 | 299 | 299 | 52 | 52 |
| E 主题缺省 | 221 | 221 | 52 | 52 |

`dumpsys gfxinfo` 静止 3 秒同样报告 `Total frames rendered: 0`。

**结论**：静止的玻璃页面不持续重绘；Effect 在启动时构建一次后复用，不是逐帧重建。

**更正**：本轮早先用 1.5s/2.5s 采样得到的「每帧 6.0 / 9.75 个 Consumer」「每 Consumer 每帧 2 次 effectBuild」是**冷启动瞬态除以帧数的错误算法**，已作废。累计计数器只能取差值，不能除以帧数。

### 滚动工况：这才是真正的成本（3 次重复，ADB 合成滑动，同 APK 同手势）

| 变体 | p95 呈现 | 采样窗口帧数 | 三次重复 |
|---|---|---|---|
| A 纯色卡片（无玻璃） | **8 ms** | 558 / 568 / 580 | 8 / 9 / 8 |
| C `routeScene` 玻璃卡片 | **36–38 ms** | 416 / 418 / 418 | 38 / 36 / 36 |
| C `themeBackdrop` 玻璃卡片 | **14–15 ms** | 564 / 568 / 578 | 14 / 14 / 15 |
| E 主题缺省（= 旧行为） | **42 ms** | 392 | 单次 |

`Janky frames (legacy)`：A 1.49%、C-route **100%**、C-theme **0.00%**。

结论：

- 强制 backdrop 的 routeScene 采样把 p95 从 8ms 推到 **36–38ms（约 26fps）**，帧数还少了四分之一 —— 这是"复杂页面卡"的直接来源，且与视觉缺陷同源。
- 改采 `themeBackdrop` 后 p95 **14ms（约 71fps）**，只比无玻璃差 6ms，帧数恢复到与无玻璃持平。**视觉上同时修好了自采样糊影。**
- E 与 C-route 同级，证实当前生产行为就是这个最差分支。

口径声明：以上是 `dumpsys gfxinfo` 的 app 帧时间分位数，不是 FrameTimeline 的 Activity 层 present interval；ADB 合成滑动，不是物理手指。两者都必须在下一轮补齐，不得互相顶替。

### 消费者注册数（结构事实，与时间无关）

`regionRecord`：C=6（12 张卡片，屏内可见 6 张 → 可见性裁剪生效），D=7（多一个玻璃顶栏），A/B=0。

## 已验证的视觉缺陷（截图证据）

`.perf-runs/liquid-glass-next/m0/iso-C-*/screen.png`：**routeScene 采样的卡片会把自己内部的文字一起采样**，文字被折射/模糊成糊影。

原因：卡片内容绘制在路由树里，玻璃 Consumer 是采样该路由树的同级叠加层，卡片位置下方的场景已经包含卡片自己的文字。

这不是色调问题，无法用 tint / 模糊补偿修好。它同时解释了为什么旧包里每张卡片都必须靠不透明底色压住糊影。

`themeBackdrop` 采样源是卡片应有的语义：折射壁纸，不折射自己。

**已验证**：`.perf-runs/liquid-glass-next/m0/iso-C-theme-20261115-012122/screen.png` 中同样 12 张卡片、同样内容，改采 `themeBackdrop` 后文字完全清晰，卡片内部是壁纸的柔和折射与透镜高光，糊影消失。这是本轮唯一被截图证实的正确修复方向。

对照：`.perf-runs/liquid-glass-next/m0/app-settings/screen2.png` 是解耦后的真实设置页，卡片走 local 路径，文字清晰但没有背景折射。

## 尚未验证的假设

1. ~~`themeBackdrop` 采样能否让卡片既保留真实折射又没有自采样~~ → **已验证**：糊影消失，p95 14ms。
2. `themeBackdrop` 在**真实业务页面**（Settings / Home / ThemeSet）上的效果与成本 —— 夹具结论不能直接外推到长列表与多 Provider 页面。
3. 双次视图树遍历（`routeTraversal ≈ 2`）在 pass-through 模式下的实际 UI 线程占比 —— 本次静态测量是 1.25，未进入 pass-through 高频路径。
4. 滚动工况下的 p95 呈现间隔与 deadline miss —— **尚未测**，需要 FrameTimeline。
5. 六形状视觉对比 —— **尚未重跑**；且固定参考 PNG 未被 Git 跟踪，干净克隆无法复现（见 `harness-guide.md` §2）。

## 当前阻塞

无硬阻塞。构建环境有两个已解决的坑，记录备查：

- 磁盘一度 99% 满导致 Gradle 静止；已清理可再生 trace（9.9GB）。
- `onnxruntime-react-native` 用 `latest.integration` 解析 AAR，版本在 1.30/1.31/1.32 之间漂移，CMake 缓存会指向已删除的 AAR 路径。修法：删该模块 `.cxx` 后重建。**这是可复现性隐患，验收记录必须写下当次 AAR 版本。**

## 下一步

1. 在真实 Settings 页面把 `Surface` 切到 `themeBackdrop`，截图 + 滚动测量后再决定默认值（夹具已证明它比 routeScene 快 2.5 倍且视觉正确）。
2. 用 FrameTimeline 复核 p95（当前是 gfxinfo 口径）。
3. 进入 M1：把光学实现从 `GlassViewRenderer` / Provider 中剥离成独立原生 demo，六形状。
4. 补 FrameTimeline 滚动工况测量（A/C/D 对照）。
5. 提交本轮已验证改动。

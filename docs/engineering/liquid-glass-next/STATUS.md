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

APK `9e66f2dbab88d0a85b45710a8dc6ba1703e6464f8894767209fe54d3e650d61e`，已安装并与本地哈希一致。
每变体冷启动，`cards=12`，静态（未滚动），`uiFrameCount` 为引擎真实调度的玻璃帧数。

| 变体 | 组成 | consumerDraw/帧 | effectBuild/帧 | routeTraversal/帧 | regionRecord |
|---|---|---|---|---|---|
| A | 纯色卡片 + 纯色顶栏 | **0** | 0 | 1.00 | 0 |
| B | Local 玻璃卡片 + 纯色顶栏 | **0** | 0 | 1.00 | 0 |
| C | Backdrop 玻璃卡片 + 纯色顶栏 | **6.0** | 12.0 | 1.25 | 6 |
| D | Backdrop 卡片 + 玻璃顶栏 | **9.75** | 13.0 | 1.25 | 7 |
| E | 主题缺省（= 旧行为） | **9.75** | 13.0 | 1.25 | 7 |

结论（有数的，不是推测）：

- Local 玻璃**不注册任何 Consumer**，零背景采样成本 —— 解耦生效，`sampling="local"` 终于可达。
- 12 张卡片在屏可见 6 张 → 6 个 Consumer，说明可见性裁剪在工作。
- 每个 Consumer 每帧 **2 次 RenderEffect 构建**（`effectBuild/consumerDraw = 2.0`），说明效果对象**逐帧重建**，没有跨帧复用。这是可直接量化的浪费。
- D 与 E 完全相同 → 证明主题材质在没有显式 `sampling` 时仍然缺省走 backdrop，旧行为保持。

### 场景源对照（`src=theme`，卡片改采 `themeBackdrop`）

| 变体 | 采样源 | consumerDraw/帧 | effectBuild/帧 | routeTraversal/帧 |
|---|---|---|---|---|
| C | `routeScene` | 6.0 | 12.0 | 1.25 |
| C | `themeBackdrop` | **90.0** | 12.0 | 1.00 |

`themeBackdrop` 在视觉上正确（见下节），但消费者重绘次数高出 15 倍：360 次绘制 / 4 帧 / 6 张可见卡片 = 每张卡片在采样窗口内被重绘约 60 次。合理推断是主题壁纸的持续失效在反复拉取所有 Consumer，但这**尚未用 trace 证实**，不得当作结论。`effectBuild` 两次相同（12/帧），说明成本不是来自效果重建，而是来自绘制次数。

## 已验证的视觉缺陷（截图证据）

`.perf-runs/liquid-glass-next/m0/iso-C-*/screen.png`：**routeScene 采样的卡片会把自己内部的文字一起采样**，文字被折射/模糊成糊影。

原因：卡片内容绘制在路由树里，玻璃 Consumer 是采样该路由树的同级叠加层，卡片位置下方的场景已经包含卡片自己的文字。

这不是色调问题，无法用 tint / 模糊补偿修好。它同时解释了为什么旧包里每张卡片都必须靠不透明底色压住糊影。

`themeBackdrop` 采样源是卡片应有的语义：折射壁纸，不折射自己。

**已验证**：`.perf-runs/liquid-glass-next/m0/iso-C-theme-20261115-012122/screen.png` 中同样 12 张卡片、同样内容，改采 `themeBackdrop` 后文字完全清晰，卡片内部是壁纸的柔和折射与透镜高光，糊影消失。这是本轮唯一被截图证实的正确修复方向。

对照：`.perf-runs/liquid-glass-next/m0/app-settings/screen2.png` 是解耦后的真实设置页，卡片走 local 路径，文字清晰但没有背景折射。

## 尚未验证的假设

1. `themeBackdrop` 采样能否让卡片既保留真实折射又没有自采样。
2. `effectBuild` 逐帧重建能否安全缓存 —— 需要视觉等价证明，不能只看帧率。
3. 双次视图树遍历（`routeTraversal ≈ 2`）在 pass-through 模式下的实际 UI 线程占比 —— 本次静态测量是 1.25，未进入 pass-through 高频路径。
4. 滚动工况下的 p95 呈现间隔与 deadline miss —— **尚未测**，需要 FrameTimeline。
5. 六形状视觉对比 —— **尚未重跑**；且固定参考 PNG 未被 Git 跟踪，干净克隆无法复现（见 `harness-guide.md` §2）。

## 当前阻塞

无硬阻塞。构建环境有两个已解决的坑，记录备查：

- 磁盘一度 99% 满导致 Gradle 静止；已清理可再生 trace（9.9GB）。
- `onnxruntime-react-native` 用 `latest.integration` 解析 AAR，版本在 1.30/1.31/1.32 之间漂移，CMake 缓存会指向已删除的 AAR 路径。修法：删该模块 `.cxx` 后重建。**这是可复现性隐患，验收记录必须写下当次 AAR 版本。**

## 下一步

1. 查清 `themeBackdrop` 下 consumerDraw 高 15 倍的真正原因（需 Perfetto trace，不是推断）。
2. 决定 Hyper UI `Surface` 的默认采样：`local`（当前）还是 `themeBackdrop`（视觉正确但绘制次数高）。在查清成本前不切换。
3. 进入 M1：把光学实现从 `GlassViewRenderer` / Provider 中剥离成独立原生 demo，六形状。
4. 补 FrameTimeline 滚动工况测量（A/C/D 对照）。
5. 提交本轮已验证改动。

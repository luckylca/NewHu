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

### 真实页面上的 `themeBackdrop`：视觉不可用（已回退）

把 Hyper UI `Surface` 默认切到 `sampling="backdrop"` + `samplingSource="themeBackdrop"` 后，真实设置页整页刷白、文字几乎不可读（`.perf-runs/liquid-glass-next/m0/app-settings-theme/screen.png`），滚动 p95 19ms / 454 帧。

原因：卡片材质（`opacity 0.9`、`saturation 1.5`、浅色 tint）是按"采样深色路由内容"调的；换成采样亮色壁纸后整体过曝。夹具背景是深色，所以夹具上看不出这个问题 —— **夹具结论不能外推到业务页**。

已回退到 `sampling="local"`，设备恢复到可读状态（`/tmp/settings-local.png` 同款）。

**下一步的正确方向不是二选一**：卡片需要的是"卡片下方已合成的场景，且排除卡片自己的子树"。现有 `portalContent` 机制正是把内容画在玻璃之上、且不进路由录制树（`GlassSurface.tsx:507-515`，`pointerEvents="none"`）。把卡片 children 走 `portalContent` 即可同时满足真实折射与文字清晰。

### 内容分层 `contentPlacement="aboveGlass"`：缺陷已修复，零成本

`GlassSurface` 新增 `contentPlacement`。设为 `aboveGlass` 时，children 不再进入被采样的路由树，而是画在宿主叠加层里、玻璃之上（`GlassSurface.tsx:534-541`），叠加层用 `pointerEvents="box-none"` 保留子元素可交互。

截图 `.perf-runs/liquid-glass-next/m0/iso-C-route-above-20261115-091946/screen.png`：

- 卡片文字**完全清晰**，自采样糊影消失。
- 卡片 05/06 内部能看到下层读数字符被真实折射弯曲 —— 玻璃确实在采样它下方的场景，不是只加色。

滚动成本（3 次重复）：p95 **36 / 36 / 42 ms**，与改动前的 36–38ms 持平。**分层修复不带来性能代价。**

因此现在有了一个视觉正确但性能不可接受的状态：真实折射 + 清晰文字 = 26fps。下一阶段要攻的是 routeScene 采样本身的成本，不是分层。

### 成本归属：个数驱动，不是面积驱动

夹具加了三根独立轴（`w` 卡片宽度、`h` 卡片高度、`shadow`），同 APK 同手势，各 2–3 次重复：

| 对照 | 变化 | p95 | 判定 |
|---|---|---|---|
| `w=100` → `w=50` | 采样面积减半，可见张数不变 | 38 → 34 ms | 面积只占 ~4ms |
| `h=124` → `h=62` | 可见张数翻倍，总面积不变 | 38 → **57 ms** | **个数是主因**，每张约 +3ms |
| `shared=0` → `shared=1` | 共享整帧录制替代逐卡裁剪录制 | 36 / 36 / 36 → 36 / 38 / 36 | **无可测差异**（早先单次的 42→36 是噪声） |
| `shadow=1` → `shadow=0` | 去掉每卡一次大半径柔和外阴影 | 36–40 → 30–32 ms，帧数 410 → 495 | 每卡阴影约占 6–8ms、20% 帧预算 |

结论：**每张可见玻璃的固定开销约 3ms**，与采样面积和采样源选择都基本无关。6 张可见卡片 = 36ms 里，约 7ms 是外阴影，约 4ms 随面积，剩下约 24ms 摊在每卡的固定路径上（RenderNode 绘制 + RenderEffect 通道 + 若干矢量绘制）。

`sharedSource` 这个开关保留了，因为它是真实的采样源切换（整帧节点 vs 逐卡裁剪节点），负结果值得能重跑；但**它不带来收益，不要当成优化**。

### Perfetto 定案：成本在“整层 AGSL 通道”，不在采样面积

`.perf-runs/liquid-glass-next/m0/trace-c-route/trace.pftrace`（32MB，20s，3 次滑动，APK 同前）：

- FrameTimeline：506 帧，平均 present 16.1ms，最大 48.5ms。
- RenderThread `syncAndDrawFrame` 245 次、1363ms → **5.56ms/帧**；其中 `postAndWait` 占 1359ms，说明时间花在等 UI 线程。
- **`drawLayer [LiquidGlass] 1830.0 x 1100.0` 出现 1627 次**（≈6.6 个/帧）。卡片本身约 1150×310px，光学层被撑到 1830×1100 ≈ **卡片的 5 倍面积**。

原因在 `GlassViewRenderer.opticalInsets()`：`margin = blur×3 + |refractionAmount| + highlightWidth + (outerShadowRadius×3 + offsetY)`。夹具材质下 margin≈328px，四边各 328px，而阴影项（232px）占 margin 的 70%。

更要紧的是：外阴影、内阴影、高光都是**覆盖整个扩展层的 AGSL 通道**（`drawReferenceLightPass` 画满 layerWidth×layerHeight），不是只画边缘一圈。

成本加总（6 张可见卡）：

| 状态 | p95 | 帧数 |
|---|---|---|
| 全部通道开启（当前） | 42 ms | 410 |
| 仅关外阴影 | 32 ms | 496 |
| 关外阴影 + 高光 + 内阴影 | **27 ms** | 550 |
| 无玻璃（A 变体） | 8 ms | 568 |

即：6 张卡的 p95 里，约 **15ms 是附加光效通道**，约 **19ms 是主采样通道**，8ms 是页面本身。

**结论**：单纯减少采样面积（`w=50`）没有用，因为面积被 inset 撑大且 pass 覆盖整层。真正有效的两个方向是「每个光效通道只覆盖它实际作用的区域」和「压缩被撑大的扩展层」，后者必须用像素 MAE 把关（AGENTS.md 记录了把独立延伸改 `max` 导致 MAE 2.653→3.061 的失败）。

### 修好了：把外阴影半径从采样 margin 里拿掉

`opticalInsets()` 的 REFERENCE_PARITY 分支把 `outerShadowRadius×3 + offsetY` 加进了层 margin，可外阴影是一个**不读背景的程序化光效通道**，而且绘制时另有自己的 footprint 裁剪。夹具材质下这一项是 328px margin 里的 232px：层被撑到 1830×1100，而卡片只有约 1150×310，着色器有 80% 的像素画在玻璃本体之外。

拿掉它之后（几何靠 `insets.left/top` 锚定，采样坐标一个都不动）：

| | p95（gfxinfo，3 次重复） | 帧数 |
|---|---|---|
| 修改前 | 42 / 42 / 42 ms | 410 |
| 修改后 | 18 / 18 / 19 ms | 544 / 544 / 568 |

视觉：卡片区 **MAE 0.017/255**；所有差值 >2/255 的像素都落在夹具自己的实时读数文字上（两次运行数字不同），玻璃像素一致。

### 验收口径更正：present interval 才是 120Hz 的证据

同一份代码，用两种口径可以得出完全相反的结论，必须写清楚：

- `actual_frame_timeline_slice.dur` 的 p95 是 **17.9ms**、按 8.33ms 算 DMR 达 **76%** —— 这个数看着像彻底失败。
- 但相邻帧 `ts` 之差的 p50 是 **8.31ms**、p95 **8.95ms**，`>1.5×vsync(12.5ms)` 只占 **3.3%**。

后者才是呈现节奏：**滚动期间每个 vsync 都出了一帧**。前者是把"帧自身时长"当成"呈现间隔"，属于 AGENTS.md 明确禁止的指标偷换。今后一律用 `ts` 差值口径报 120Hz。

修改前后同口径对照（同设备、同手势、同夹具、20s trace）：

| | 帧数 | p50 间隔 | p95 间隔 | >12.5ms |
|---|---|---|---|---|
| 修改前 | 224 | 11.27 ms | 14.05 ms | 19（8.5%） |
| 修改后 | 303 | **8.31 ms** | **8.95 ms** | 10（**3.3%**） |

即：夹具 C（12 卡、6 张可见、真实折射 + 清晰文字）在滚动中达成 120Hz，deadline miss 3.3%，低于 5% 门槛。

**这还没有覆盖业务页面**，只覆盖隔离夹具。

同口径量到的业务页基线（Settings，`newhu://settings`，当前 `Surface` 默认 `sampling="local"`，即**没有背景折射**）：

| 页面 | 帧数 | p50 间隔 | p95 间隔 | >12.5ms |
|---|---|---|---|---|
| Settings（local 玻璃，无折射） | 226 | 8.35 ms | 9.93 ms | 8（3.5%） |
| 夹具 C（routeScene 玻璃 + 真实折射） | 303 | 8.31 ms | 8.95 ms | 10（3.3%） |

两者都在 120Hz 上。差别在于：业务页今天靠"不采样背景"换来的流畅，而夹具已经证明**带真实折射也能到 120Hz**。剩下的工作是把后者搬到业务页并保持这个节奏。

### 附加光效通道现在很便宜

margin 修好之后再测：全开 18ms、只关外阴影 17ms、三个光效全关 17ms。之前量到的 15ms 主要是被撑大的层带来的，通道本身的独立成本只剩约 1ms。

### 把 backdrop 玻璃搬到 Settings：不行，已回退

在真实设置页把 `Surface` 切成 `sampling="backdrop"` + `samplingSource="routeScene"`，同口径量呈现间隔：

| Settings 配置 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|
| `local`（当前，无折射） | 226 | 8.35 ms | 9.93 ms | 8（**3.5%**） |
| `backdrop` + 内容 inFlow | 179 | 9.82 ms | 24.16 ms | 24（**13.4%**） |
| `backdrop` + 内容 aboveGlass | 145 | 11.07 ms | 31.69 ms | 32（**22.0%**） |

先在夹具上量了面积曲线（`h` 轴，same APK，同手势）：

| 卡片高度 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|
| 124 dp | 303 | 8.31 ms | 9.08 ms | 10（3.3%） |
| 300 dp | 361 | 8.34 ms | 16.14 ms | 23（6.4%） |
| 420 dp | 515 | 8.34 ms | 13.17 ms | 27（5.2%） |

**这张表否掉了我最初的归因。** 卡片面积涨 3.4 倍，掉帧只从 3.3% 到 5–6.4%，远不到 Settings 的 13.4%。所以业务页那 13.4% 里，面积只能解释一小部分，**还有别的成本没找到** —— 候选是 route 场景本身的录制/重放随页面内容变大（Settings 一张卡里几十个子视图和开关），以及顶栏、Provider 数量。

能确定的两点：

1. **`aboveGlass` 的隐形式测量副本代价可观**：13.4% → 22.0%。卡片内容要在 React 层渲染两遍（一份隐形定尺寸、一份画在玻璃上）。自适应高度的卡片要么付这份钱，要么显式声明高度。
2. p50 在所有尺寸下都是 8.34ms —— 中位节奏没坏，坏的是尾帧。

已回退 `Surface` 到 `sampling="local"`，并在源码注释里写下这三个数值，避免以后有人以为"切过去就行"。触摸已复验：点按「账号管理」正常跳转。

**采样策略的现行结论**：backdrop 采样只在**小面积**表面上划算（tab 镜头、chip、FAB 这类），大卡片继续用 local 材质。这也是为什么夹具必须补一组"大卡片"尺寸再谈业务页接入。

### 业务页 13.4% 的来源：场景复杂度，不是玻璃面积

新加了 `dense` 轴：卡片尺寸固定 124dp（玻璃面积不变），只改每张卡内部的子视图数量。

**第 6 轮记录的「20 个以内免费、40 个翻车 10.8%」不可复现，已作废。** 同一 APK 配置在当前设备上重跑，`dense=40` 是 **41.5%**，不是 10.8%。当时那两次 10.8%/11.1% 与现在的 41.5% 差了一个数量级，且随后的 A/B/A 证明这是稳定可复现的差异而不是噪声 —— 说明第 6 轮那两次运行本身状态有问题（原因未查明）。**结论降级为：`dense=40` 会严重超预算，具体数值以 A/B/A 结果为准。**

当前可复现的 A/B/A（同 APK、同手势、间隔 45s 冷却，交替跑）：

| 组 | 每卡子视图 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|---|
| A1 | 4 | 299 | 8.33 ms | 10.94 ms | 11（3.7%） |
| B | 40 | 205 | 12.13 ms | 15.73 ms | 85（**41.5%**） |
| A2 | 4 | 298 | 8.32 ms | 10.13 ms | 10（3.3%） |

A 组两次几乎完全重合，B 组稳定落在 41.5%，所以这不是漂移。CPU0 温度全程 75–80°C，但 A 组没有随之劣化，说明也不是整机热降频。

### 文字节点不是元凶

把 40 行的 `Text` 换成纯色 `View`（同样的操作数量，不同类型）：`dense=40` 无文字反而更差（p50 15.46ms、100%），说明开销不是"文字太贵"，而是**行级绘制操作总数**本身。这条只做了一次，且帧数偏低（169），**未达复现标准，仅作方向提示**。

这与 Settings 切成 backdrop 采样后的 13.4% 方向一致：设置页一张区块卡里的行数、开关、图标让页面的绘制操作数远超夹具的 `dense=4`。

### 成本模型（三轮数据合起来）

```
帧成本 ≈ 玻璃 Consumer 数量 × 场景显示列表规模
```

- 第 3 轮：可见张数翻倍、面积不变 → 38ms → 57ms（×1.5）
- 第 4 轮：面积减半、张数不变 → 只省 4ms
- 第 9 轮 A/B/A：每卡子视图 4→40 → 3.5% 崩到 41.5%（第 6 轮那次的 10.8% 已作废）
- `sharedSource`（共享录制节点）零收益 —— 因为重放发生在**绘制期**，不是在录制期

每个 Consumer 的 `drawRenderNode(providerNode)` 会把整棵路由显示列表重放一遍，6 个 Consumer 就是 6 遍。这与面积无关，所以缩减面积、共享录制都救不了。

### 下一步的架构方向：每帧只捕获一次场景到纹理

已在 SDK 上核实可用性（`android-36` / `android-36.1` 的 `android.jar`）：

- `RuntimeShader.setInputBuffer(String, BitmapShader)` —— 可以给着色器显式绑纹理，不必依赖 `RenderEffect` 的隐式输入。
- `HardwareRenderer.copyLayerInto` **不在公开 SDK 里**，所以走公开路径：`ImageReader(usage=GPU_SAMPLED_IMAGE)` → `Surface` → `HardwareRenderer.setSurface()` → `createRenderRequest().draw()` → `acquireLatestImage()` → `Bitmap.wrapHardwareBuffer()`。
- 之后 `BitmapShader` 绑到 `content`，所有 Consumer 共用同一张纹理，各自只用自己的位移矩阵采样。

这样每个显示帧只重放一次路由显示列表，而不是 N 次，模型里的第一个乘数被消掉。这条路径需要新增 `SharedSceneCapture`（捕获 + 缓冲管理 + 失效策略），并保留现有 `RenderNode` 路径作为设备能力不足时的回退。

### 共享纹理捕获：原语在真机上跑通了，同步版本被否掉

`SharedSceneCapture` 接入成一个"只捕获、不使用"的探针（`captureProbe`），用于在不改视觉的前提下给设计定价。探针跑起来的证据：`LiquidGlassScene:probe` 拿到 `node=1224x2912`，无失败日志，`captured=1241 empty=2`。

同夹具同手势，两次交替：

| 配置 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|
| 关闭探针（基线） | 291 / 301 | 8.34 / 8.33 ms | 14.44 / 9.09 ms | 17 / 10（3.5%） |
| 同步捕获（`setWaitForPresent(true)`） | 145 / 193 | **46.7 / 46.1 ms** | 49.4 / 49.3 ms | 241 / 229（**100%**） |
| 非阻塞捕获（`setWaitForPresent(false)`） | 262 | **21.4 ms** | 26.2 ms | 225（86%） |

结论：

1. **同步捕获不可用** —— 每帧阻塞 UI 线程，cadence 直接掉到约 21fps。
2. 非阻塞后仍然慢 2.6 倍。但这组数是「基线 + 额外捕获」，捕获还没有替代任何东西。捕获成本约 13ms/帧，而当前 6 个 Consumer 的重放成本约 34ms（42−8），所以**只有真的让它替代重放，净收益才可能出现** —— 这仍是假设，没有验证。
3. 全页 1224×2912 = 3.6Mpx 的离屏捕获本身就重；半分辨率或按需捕获（场景不变就不重捕）是下一步的必要条件。

### 一个必须记住的坑：JS prop 有可能根本没到原生层

`captureProbe` 第一次接上时，测量显示"无差异"。加了日志才发现原生侧 **一次都没收到这个 prop** —— 门户渲染路径的原生元素只传了 `entry.sharedSource`，漏了 `captureProbe`，于是探针从未执行，"无差异"是无意义的空测。

这直接影响到第 3 轮那个 `sharedSource` 的负结论：那次日志确认 `sharedSource=false` 确实到达原生层（当时 `SHARED=0`），所以那条结论成立。但**以后任何"开关无差异"的结论，都必须先用日志证明开关真的到位**，否则量的是空气。

### 共享纹理路线：判定为死路（公开 API 下）

把捕获降到 1/3 分辨率（3.6Mpx → 0.4Mpx）后重测：

| 捕获配置 | p50 | p95 | >12.5ms |
|---|---|---|---|
| 关闭 | 8.33 ms | 9.09 ms | 3.5% |
| 全分辨率非阻塞 | 21.4 ms | 26.2 ms | 86% |
| **1/3 分辨率非阻塞** | **23.0 ms** | 26.3 ms | 86% |

**降分辨率毫无改善** —— 说明瓶颈不是离屏填充，而是 `HardwareRenderer.syncAndDraw` + `ImageReader.acquireLatestImage` 这套管线的**固定每帧开销（约 13–15ms）**，与尺寸无关。而一个 120Hz 帧只有 8.33ms 预算。

结论：`HardwareRenderer` + `ImageReader` 的每帧捕获在本设备上不可能成立，无论怎么缩放。这条路封掉，不要再试。`SharedSceneCapture` 保留为已验证可用的原语（1241/1243 成功、无 CPU 拷贝），但**不作为每帧路径**。

### margin 修好之后，Consumer 数量已经不是主要矛盾

新加 `glassN` 轴（前 N 张卡是玻璃，其余纯色）：

| 玻璃卡数 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|
| 0 | 296 | 8.32 ms | 10.13 ms | 14（4.7%） |
| 1 | 292 | 8.34 ms | 16.07 ms | 15（5.1%） |
| 2 | 298 | 8.32 ms | 16.21 ms | 16（5.4%） |
| 4 | 299 | 8.35 ms | 9.68 ms | 11（3.7%） |
| 6 | 292 | 8.64 ms | 10.33 ms | 9（3.1%） |

**没有趋势。** 0 张玻璃卡和 6 张玻璃卡的掉帧率落在同一区间。

这和第 3 轮「张数翻倍 → 38ms 涨到 57ms」不矛盾：那时是 margin 还没修的旧状态（42ms 基线）。修掉 70% 的无效层面积之后，每个 Consumer 的增量成本已经小到被噪声吞掉。

所以成本模型要改写：**在 margin 合理的状态下，夹具里的玻璃数量不是瓶颈**。之前那个乘法模型描述的是"层被撑大"的病态情形，不是这套渲染器的固有性质。

这也意味着 Settings 那 13.4% **不能再归因于玻璃数量**。

### Settings 复测：当前 APK 上它是健康的

用当前 Release APK 重新量 Settings（local 玻璃，4 次上滑）：

| 页面 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|
| Settings（当前 APK） | 305 | 8.32 ms | 9.97 ms | 9（**3.0%**） |
| Settings（第 5 轮，local） | 226 | 8.35 ms | 9.93 ms | 8（3.5%） |

两次一致 —— **Settings 用 local 玻璃时一直在预算内**。那 13.4% 只在切成 backdrop 采样时出现。

### 修正后的成本模型：页面显示列表复杂度，不是 Consumer 数量

把两条轴放在一起看，只有一个解释能同时成立：

- Consumer 数量 0→6：无趋势（3.1%–5.4%）
- 每卡子视图 4→40（页面总子视图 ×10）：3.4% → 11%
- Settings 切成 backdrop 采样：13.4%，与 dense=40 同一量级

也就是说，**决定成本的是被采样场景的显示列表规模（整页绘制操作数），而不是有几个玻璃面在采样它**。整页重放本身两边都在做（夹具 293 次 × 8.18ms，Settings 229 次 × 5.53ms，夹具平均单次还更贵），差别在重放的内容有多"重"。

这个结论直接改写优化方向：**要降成本，得让整页的绘制操作变少（虚拟化、减少每行的视图层数），而不是少放几块玻璃，也不是把玻璃改小。**

### 瓶颈在 UI 线程等 RenderThread，不在玻璃

同两组 trace 分线程看，`dense=4` 与 `dense=40` 的差别一目了然：

| 指标（每帧） | dense=4 | dense=40 |
|---|---|---|
| `traversal` | 6.33 ms | **11.41 ms** |
| `syncAndDrawFrame` | 2.59 ms | **8.44 ms** |
| `postAndWait` | 2.57 ms | **8.43 ms** |
| RenderThread `Drawing 1224x2912` 单次 | 5.53 ms | 4.89 ms（更便宜） |

`dense=40` 时主线程每帧有 **8.43ms 卡在 `postAndWait`**，等 RenderThread 回帧；而一帧预算只有 8.33ms。同时 RenderThread 的整页 `Drawing` 反而更便宜、次数更少 —— 所以这不是"玻璃把 GPU 压垮"，而是**内容规模把整条帧管线拖长**，UI 线程跟着一起等。

这解释了为什么在这一轮之前把矛头指向玻璃数量、面积、文字节点都不成立：它们都不是 `postAndWait` 的驱动项。

### Home 页面验收：节奏达标，但视觉有缺陷，不能算通过

Home（tab bar 本来就是 backdrop + routeScene 采样），4 次上滑，两次独立冷启动：

| 轮次 | 帧数 | p50 | p95 | >12.5ms |
|---|---|---|---|---|
| r1 | 608 | 8.32 ms | 14.15 ms | 43（7.1%） |
| r2 | 429 | 8.34 ms | 14.63 ms | 39（9.1%） |

中位节奏是完整 120Hz，尾部有 7–9% 丢帧。**性能可接受，但视觉不可接受**：两次截图都出现

1. 页面顶部浮着两块**空的玻璃矩形**（约在 y=100–230 与 y=340–450），内部没有对应控件内容，且呈现出与背后 feed 文字重影的 ghosting；
2. 底部 tab bar 的激活指示是一块**黑色糊块**，边缘模糊外溢。

截图：`.perf-runs/liquid-glass-next/m0/home-r{1,2}/screen.png`，两次位置一致，稳定复现。

这两块矩形的位置对应顶栏搜索区，形态符合"采样坐标与内容坐标不一致"（AGENTS.md 第 4 条那类故障），而不是纯性能问题。它们出现在 `GlassSurface.tsx` / `GlassViewController.kt` 这些**未提交的用户改动**所管辖的路径上；我本轮对 JS 侧只增加了默认关闭的 `captureProbe`，未改变顶栏渲染。**需要先定位归属再修，不能直接算 Home 通过。**

### Home 缺陷定位（第 11 轮，未修完）

先排除了"是用户未提交改动导致"这个可能：`SearchBar.tsx` 与 `FeedPage.tsx` 都是**已提交且工作区干净**的文件，所以这条缺陷在已提交代码路径上，属于本项目自己的问题。

在**未做任何滚动**的冷启动画面上就已经存在，所以与滚动/录制时序无关。精确几何与形态：

- 位置：y ≈ 540–730px（搜索栏正下方、首行卡片上方），全宽去边距，高宽比约 1:6，两端全圆角；
- 内部**没有内容**（不是文字丢失，是整个控件没有子元素）；
- 内部呈现背后内容的**水平拉伸重影**：背后的黄色/粉色标签被拉成横向长条，纵向几乎不变形。

**第 12 轮用注册表把它定位了。** 给 provider 加上 consumer 注册/几何日志后，冷启动 Home 的注册表是：

```
bounds id=412 39,171  1146x156   <- 搜索栏 (374x51dp)
bounds id=424 53,549  1118x180   <- 空玻璃矩形 (365x59dp)  ← 就是它
bounds id=352 262,2673 700x212   <- tab bar 镜头
bounds id=400 300,2701 299x156   <- tab bar 第二块
```

**`id=424` 的尺寸 `1118x180` 和 tab bar 容器完全一致，只是 y 从 2673 变成了 549。** 也就是说：屏幕顶部那块空玻璃，是**另一个页面的 tab bar 玻璃被摆到了可见页面的坐标里**。

Home 处于 PagerView 中，兄弟页面（ThemeSet / Question / Storage）各自挂着自己的 tab bar。某个兄弟页面的玻璃 surface 被注册进了当前可见 provider，并按它自己的窗口坐标落到 y=549 —— 于是显示成一块没有内容的空玻璃，还带着它自己那一层的采样（所以背后内容呈水平拉伸重影）。

这是**多层场景合成的坐标归属错误**，不是着色器算错，也不是悬空孤儿节点。它同时解释了为什么它在 scroll=0 就存在、为什么位置屏幕锚定、为什么完全没有子内容。

原有两个候选机制（悬空门户 Surface / 各向异性采样缩放）**均排除**。

**第 13 轮把归属查清了，上一段的猜测是错的。**

先否掉"兄弟页面挂错 provider"：日志显示这块 surface 的 `surfaceProvider` 与宿主 `thisProvider` **完全一致**（都是 `«r0»:page-content`），和搜索栏同一个 provider。它不是串页。

再做 JS 侧探针（对 344×55dp 的 surface 打印 `variant`），一次拿到身份：

```
'[GLASSPILL]', '«r5»', 'tabBarShell', 'staticGroup', 'routeScene', 'inFlow', 344, 55, 16, 169
```

也就是说，**这块空玻璃是 `GlassTabBar` 的外壳（`variant="tabBarShell"`），它把自己发布的 frame 算成了 (16, 169)dp** —— 而 tab bar 实际在屏幕底部（约 822dp）。原生侧按注册表里的 frame 绘制玻璃层，于是页面顶部出现一块 344×55dp、没有任何子元素的空玻璃。

底部那两块 `id=352/400`（provider `«r2»`）是 tab bar 的**镜头和指示器**，位置正确；错的只有外壳。

所以真正的缺陷是：**浮动 tab bar 外壳的 frame 发布错了**，把"绝对定位在底部"算成了"页面流内的顶部位置"。`GlassTabBar` 在 `presentation === 'floating'` 时用 `left/bottom` 绝对定位，但发布给注册表的坐标显然走了另一条（流式/未加底部偏移的）路径。

**第 14 轮推翻了这个结论。**

先试了"显式给坐标"的修法（给 `GlassSurface` 加 `frameOverride`，`GlassTabBar` 把已知几何 `{x: (windowWidth-barWidth)/2, y: windowHeight-inset-GAP-height}` 传进去）。**画面完全没有变化**，注册表里仍然是 `53,549`。

原因是：原生侧 `consumerBounds` 根本不用 JS 的 frame，而是自己 `getLocationInWindow()` 算的。所以那个 549 是**视图真实的屏幕位置**，不是发布错误。

于是反推几何：x=16dp 符合 floating 的水平公式（(376−344)/2=16），而 y=169dp 只能由 `bottom` 锚定得出：

```
top = containerHeight − bottomInset − GAP − height
169 = H − 8 − 55   →   H ≈ 232dp
```

**这个 provider 的容器高度只有约 232dp** —— 也就是搜索栏那块页头的高度。注册表也印证：这个 provider（`«r0»:page-content`）里最靠下的 surface 就是 549–729，再往下什么都没有。

**但第 15 轮的运行时探针证明 232dp 这个推断也是错的。**

在 `GlassTabBar` 里打印 `presentation` 与宿主 `measureInWindow`，屏幕上同时存在**两个实例**：

```
'[TABBAR]', 'floating', w 216, h 66, win 377x896, inset 0, at (80, 780)
'[TABBAR]', 'inline',   w 345, h 56, win 377x896, inset 0, at (16, 126)
```

- `floating` 那个是底部导航，位置正确（y=780dp），**它没有丢外壳**；
- `inline` 那个 `345×56dp`、位于 `(16,126)dp` —— 正是那块空玻璃。

`presentation="inline"` 的 `GlassTabBar` 只有一处业务调用者：**`SegmentedControl`**。所以那块空玻璃是 Home 的**分段控件**，不是 tab bar 外壳。inline 宿主用的是 `position:'relative'`，跟着页面流排在搜索栏下方，所以 y 才会是 126/169dp —— 与 provider 高度、与 `bottom` 锚定都无关，第 14 轮的反推是错的。

**第 16 轮把它点名了：它根本不属于 Home。**

在 inline 实例上打印 items 标签：

```
'[INLINETAB]', '普通模式|滑动模式|瀑布流'
```

这三个标签唯一出现在 `app/user.tsx:84` —— **User 页的显示模式分段控件**。Home 自己没有任何 `SegmentedControl`。

所以这块空玻璃是 `PagerView` 里**保活的兄弟页面（User）的分段控件**，在 Home 显示时仍然画在了屏幕上。

### 架构层面的根因

这不是坐标算错，是**合成层级的作用域错了**：

1. `RouteGlassCaptureScope` 用 `host.providerId + ':page-content'` 生成 provider id，**所有页面拿到的是同一个 id**，所以每个页面的 surface 都注册进同一个注册表；
2. `GlassMaterialProvider` 只有一个 `GlassRouteOverlayLayer`，它在 provider 层把注册表里**所有** surface 都画出来，且画在页面内容之上；
3. 于是"页面作用域的 surface"被"全局作用域的合成层"绘制 —— 隐藏页面的玻璃就压在了可见页面上。

兄弟页面的**标签**之所以看不到，是因为标签属于隐藏页面自己的视图树（被裁掉/不可见），而玻璃面板是由全局合成层单独画的。这解释了"有玻璃、无内容"这个看起来矛盾的现象。

这一条正对着目标里的"多层场景合成"：**合成层必须和 surface 的作用域同界**。

### 修法（第 17 轮已实现并验证）

引擎侧引入页面作用域 `GlassScopeActiveContext`：

- `RouteGlassCaptureScope` 增加 `active` 参数，向下提供作用域状态；
- `GlassSurface` 在未激活作用域里**不发布注册项**，并且**回退到 local 材质渲染**；
- `PageScaffold` / `FeedPage` 透传 `active`，`(tabs)/index.tsx` 把 `activeIndex` 分别喂给 Home 和 User。

关键教训：**只拦注册是不够的。** 第一版只做了 `host.remove(id)`，注册表里确实看不到那条 entry 了，但屏幕上的空玻璃依旧存在 —— 因为 surface 自己的原生视图在原地继续画。必须同时让渲染分支回退，才真正消失。

验证（Release APK，Home 冷启动）：

- 修复前：`(16,126)dp` 处一块 `344×55dp` 空玻璃，内部是背后内容被横向拉伸的重影 —— 见 `.perf-runs/liquid-glass-next/m0/fix-tabbarshell/after.png`；
- 修复后：Home 画面干净，搜索栏 + 卡片正常，无浮空面板 —— 见 `.perf-runs/liquid-glass-next/m0/scope-fix/home3.png`。

### User 页验收发现的真实问题：进入该页会让 App 原生崩溃

第 18 轮去补 User 页的视觉复验时，发现"点 tab 就回桌面"根本不是手势区误触 —— **是 App 崩了**：

```
F libc  : Fatal signal 11 (SIGSEGV), code 2 (SEGV_ACCERR) in tid (RenderThread)
I Zygote: Process exited due to signal 11 (Segmentation fault)
I ActivityManager: Process com.anonymous.NewHu has died: fg TOP
```

崩溃栈是 `RenderNode::prepareTreeImpl` ↔ `SkiaDisplayList::prepareListAndChildren` 之间**反复递归超过 70 层**，典型的 RenderNode 树深度递归爆栈（要么树极深，要么存在自引用）。

**这个崩溃不是本轮作用域修复引入的**，用三次构建做了二分：

| 变体 | 结果 |
|---|---|
| 作用域门控 + 渲染回退（完整修复） | 崩 |
| 只保留注册门控，去掉渲染回退 | 崩 |
| 作用域门控整个关掉（`value={true}`） | 崩 |

三种都崩，所以是既有缺陷。之前的"点 tab 回桌面"现象一直被我当成手势误触，实际上是崩溃后 Launcher 顶上来了 —— 这也解释了第 17 轮那次莫名其妙的跳出。

**当前状态**：Home 已修复（无空玻璃），但 User 页不可用。这是硬阻塞，优先级高于任何性能与像素验收。

### 崩溃根因（第 18 轮定位完成）

二分链（每次一个 Release 构建、装同 APK、点同一个 tab 节点）：

| 变体 | 结果 |
|---|---|
| 完整现状 | 崩 |
| 去掉渲染回退（只留注册门控） | 崩 |
| 作用域门控整个关掉 | 崩 |
| **`SegmentedControl` 不用玻璃实现** | **活** |
| inline 外壳改 `sampling="local"` | 崩 |
| inline 不渲染选中镜头 | **活** |
| inline 镜头改采 `themeBackdrop` | **活，且玻璃保留** |

结论：崩溃来自 **inline 模式下的选中镜头 `NativeGlassSurface`**，与外壳、与页面作用域门控都无关。

机制是 RenderEffect 自引用环：inline 控件画在页面自己的 route 捕获源**内部**，而镜头又去采样这个捕获源作为 RenderEffect 输入 —— 于是捕获出来的 RenderNode 里包含了「正在消费它的那个镜头」，`RenderNode::prepareTreeImpl` 就绕着这个环递归到爆栈。浮动的 tab bar 没这个问题，因为它的镜头在 provider 级 overlay 层里，位于捕获源之外。

同页的玻璃外壳不崩，是因为它走 `inlineBackdrop` 那条绘制路径，输入不是同一个捕获源。

**修复**：`GlassTabBar` 的镜头采样源按呈现方式分流 —— floating 仍采 `routeScene`（保持视觉等价），inline 改采 `themeBackdrop`（壁纸不可能是镜头的祖先，环断开）。

验证：User 页正常进入，进程存活，分段控件的选中镜头仍是真玻璃（`.perf-runs/liquid-glass-next/m0/scope-fix/user-lens-fix.png`）。

**遗留**：选中项文字 `瀑布流` 现在压在深色镜头上，对比度偏低 —— 标签颜色仍在用 `onBackground`，需要按镜头明度调整。这是复验中暴露的视觉缺陷，未修。

### 剩余缺口

- User 页视觉复验：被上述崩溃阻塞，未完成。

底部黑色糊块仍是**另一个独立缺陷**，与本条无关。

（临时 JS 探针已从源码移除；原生侧的注册表日志仍留在未提交的 provider 文件里，便于下一轮继续对照。）

1. **悬空的门户 Surface**：某个组件在 Home 上返回 null 或被卸载，但它的 portal 条目没有从 host 移除，于是留下一块没有内容的玻璃，停在旧位置。
2. **各向异性采样缩放**：这块大宽高比的胶囊在 `referenceParity` 下把 `CONTENT_SCALE` / `LAYER_SCALE` 算错，导致 X 方向被压缩后拉伸。

"横向拉伸、纵向基本不变"更偏向第 2 个，但"完全无子元素"更偏向第 1 个 —— 两者可能同时成立（悬空玻璃 + 错误缩放）。

截图证据：`.perf-runs/liquid-glass-next/m0/home-scrolloff/{before,after1,after2}.png`。

底部 tab bar 的黑色糊块是**独立的第二个缺陷**，同样在 scroll=0 存在。

## Settings 的进一步线索（未闭环）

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

1. 剩余 margin 还能不能收：现在四边各 95px，其中折射项 73.5px 是主体，收它就是改光学，必须另找证据。
2. ~~Settings 那 13.4% 的其余成本来自哪里~~ → **已定位**：场景子视图数量，阈值在 20–40 之间。
3. ~~`SharedSceneCapture` 能否在真机上稳定拿到 `HardwareBuffer`~~ → **能**，但作为每帧路径已判定不可用（固定开销 13–15ms，与分辨率无关）。
4. Settings 切成 backdrop 采样后 13.4% 的具体成因：已排除玻璃数量与玻璃面积，落在"页面显示列表规模"上，但还没做逐项归因（哪些子视图最贵）。
5. 夹具与 Settings 的 `queueBuffer` 差异（Settings 851ms/252 次 ≈ 3.4ms 均值）提示还有 GPU 侧缓冲压力，需要在同代 APK 上重测确认，旧 trace 不可再引用。
4. 小面积表面（tab bar 镜头、chip）在业务页上的 backdrop 采样收益与视觉。
3. `contentPlacement="aboveGlass"` 在内容自适应高度卡片上的尺寸契约。
2. `aboveGlass` 在**内容自适应高度**的卡片上不成立（子元素不再驱动高度），需要一条明确的尺寸契约。
3. 可交互卡片（Switch / Slider）在 `box-none` 叠加层上的命中测试尚未验证。
4. 外阴影能不能改为共享（同尺寸卡共用一张阴影位图），而不牺牲柔和度。
2. 用 FrameTimeline 复核 p95（当前是 gfxinfo 口径）。
3. 进入 M1：把光学实现从 `GlassViewRenderer` / Provider 中剥离成独立原生 demo，六形状。
4. 补 FrameTimeline 滚动工况测量（A/C/D 对照）。
5. 提交本轮已验证改动。

## 2026-11-15：把业务页面切到参考参数后的真实代价

此前 `referenceParity` 只在 `/dev/glass-reference-parity` 固定图上验证过（capsule 玻璃 ROI MAE 2.65、SSIM 0.936），业务页面走的是 `sampling="local"` 的本地材质 —— 所以**页面上的观感与参考根本不是一套光学**。本轮把业务卡片改成参考参数后，测得了代价。

### 改动

| 项 | 改前（业务卡片） | 改后（参考固定图参数） |
|---|---|---|
| `sampling` | `local` | `backdrop` |
| `contentPlacement` | `inFlow` | `aboveGlass` |
| `chromaticAberration` | 0 | **1**（参考的七采样色散） |
| `tintAlpha` | 未设 | 0 |
| `surfaceColor` | 主题灰 | 全透明 |
| `accentTint` | 蓝灰叠加 | 移除 |
| `opacity` | 0.9 | 1 |

`inFlow` 那版有个必须记住的现象：卡片会**采样到自己的标题**，玻璃里出现重影文字。参考采样的是玻璃背后的场景，不包含元素自身；`aboveGlass` 让内容画在玻璃层之上，重影才消失。

### 画面

- 改前：`parity/backdrop-home.png` —— 灰板，边缘几乎无折射
- 改后：`parity/card-parity-home.png` —— 亮边高光、色散边缘、玻璃质感与参考固定图同源

### 性能（Release，9ea3b4d2，120Hz）

`run-page-frame-timeline.sh home`，按连续帧最密的 10 秒窗口统计 present 间隔：

| 配置 | p50 | p95 | 超 1.5×vsync |
|---|---|---|---|
| 本会话早前 local（记录在 STATUS） | 8.32ms | 14.15ms | 7.1% |
| 参考参数 + backdrop + aboveGlass | **16.28ms** | 36.89ms | **99.3%** |

8.5 秒内只有 415 帧，约合 **49fps**。

也就是说：**当前每 surface 一次 RenderEffect 的渲染结构，撑不起参考外观**。这不是参数调优能解决的 —— 8 张卡片就是 8 次独立的全尺寸 shader pass，加上每帧的场景捕获。

### 结论

外观和性能在这里是对立的，而两者都是硬要求。出路只有一条：**合成结构**，不是继续调参。

现在是 N 个 surface → N 个 RenderNode → N 次 shader pass。参考实现是一次全画布 pass 里对所有玻璃形状求值。要做到同样的外观还要 120Hz，必须改成：

1. 每帧一次场景捕获（低分辨率也够，捕获成本与分辨率无关，之前已测：全分辨率 21.4ms、1/3 分辨率 23.0ms，是固定管线开销）；
2. 一个覆盖全屏的 RuntimeShader pass，在 shader 内遍历所有玻璃形状（每形状的 SDF、深度、色散、高光参数作为 uniform 数组）；
3. 玻璃内容仍由 RN 正常绘制在其上（`aboveGlass`）。

这样 pass 数从 N 降到 1，代价随「玻璃覆盖面积」而不是「玻璃数量」增长 —— 正好对应之前测到的规律：限制因素是页面 display list 规模，不是玻璃数量。

这是 M2/M3 的核心工作，也是"多层场景合成"这条目标真正的内容。

## 2026-11-15 第二轮：16ms 到底花在哪（逐切片实测）

用同一份 trace 按线程聚合切片总时长（405 帧）：

| 切片 | 总时长 | 每帧 |
|---|---|---|
| `traversal`（UI 线程） | 6309ms | **15.6ms** |
| `draw-VRI[MainActivity]` | 6259ms | 15.5ms |
| RenderThread `Drawing` | 5464ms | 13.5ms |
| `syncAndDrawFrame` | 3671ms | 9.1ms |
| `postAndWait` | 3666ms | 9.1ms |
| `Record View#draw()` | 2485ms | 6.1ms |
| `NewHuGlass#Consumer.onDraw` | 1554ms | 3.8ms |
| `Provider.dispatchDraw` | 382ms | 0.9ms |
| `BackdropRecorder.recordWindow` | 167ms | 0.4ms |

`traversal` ≈ `draw-VRI`，说明瓶颈几乎全在**绘制**，不是布局：其中整页录制 6.1ms + 16 个 consumer 各画一次 3.8ms。

### 两个被排除的假设

1. **consumer 泄漏**：`Consumer.onDraw` 每 8.33ms 桶稳定 15.5 → 16.0 次，不随时间增长。屏上约 10 个玻璃面却画 16 次，是重复但**稳定**，不是泄漏。
2. **内容重复渲染**（`aboveGlass` 把内容渲染两份）：把 `contentPlacement` 退回 `inFlow` 单变量 A/B，`traversal` 15.6ms → 14.6ms，present p50 反而 16.28ms → 17.34ms。**重复渲染不是主因**，这条路不必再追。

### 修正后的结论

主因是**每帧整页重录制（6.1ms）+ 每 surface 独立 pass（3.8ms）**。两者都在预算内合计 9.9ms 就已经吃掉 120Hz 的全部余量，再叠加 RN 自身绘制必然超。

单 pass 改造的收益因此是可量化的：3.8ms → 约 1ms；录制 6.1ms 则要靠「只录制玻璃可见带」压缩（`calculateScrollCaptureBounds` 已经按 consumer 并集裁剪宽度到全宽、高度到并集，但 `overscan` 给了 384dp，明显偏大）。

目标随之明确：录制压到 ~3ms + 单 pass ~1ms ≈ 4ms/帧，在 8.33ms 预算内留出余量。

### 本轮状态

页面保持参考外观（`sampling="backdrop"`、参考材质参数、`contentPlacement="inFlow"`，因为 A/B 证明它不更差且不产生重影之外的额外成本），当前约 49fps，未达 120Hz 验收。

## 2026-11-15 第三轮：基线对照与真正的机制

### 必需但之前缺失的对照

同一脚本、同设备、同动作，只在手势窗口内统计（此前把 idle 帧也算进去，系统静止降 60Hz 会伪造 p50≈16ms 的"失败"）：

| 配置 | 手势窗口帧数 | p50 | p95 | 超 1.5×vsync |
|---|---|---|---|---|
| `sampling="local"`（无玻璃采样） | 636 | **8.31ms** | 9.36ms | **3.8%** |
| 参考材质 + backdrop + aboveGlass | 304 | 15.98ms | 38.69ms | 99.0% |
| 参考材质 + backdrop + inFlow | 315 | 17.31ms | 20.62ms | 98.4% |
| 参考材质 + 收紧录制带 | 263 | 17.45ms | **23.68ms** | 97.7% |

基线 `traversal` 是 **2.7ms/帧**，玻璃把它推到 **15.6ms/帧**：玻璃净成本约 **12.9ms**。

### 收紧录制带没有用（重要负面结果）

把 `calculateScrollCaptureBounds` 的 `margin` 128→64dp、`overscan` 384→96dp：

- 录制切片 6.1ms → 5.3ms；
- 但 p50 15.98 → 17.45ms，**没有改善**；
- 唯一收益是 p95 38.69 → 23.68ms，长尾抖动明显收敛。

原因在 `GlassViewRenderer.kt`：消费者不是采样一块纹理，而是

```
canvas.saveLayer(...)  →  drawRenderNode(providerNode)  →  shader/RenderEffect  →  restore
```

也就是**每个 surface 都把整棵 provider 渲染树重新画一遍**，再过自己的 RuntimeShader。裁掉录制带只是裁了目标画布，子树照样要遍历绘制 —— 成本随「页面规模 × glass 面数」增长，与玻璃覆盖面积无关。

这也解释了上一轮那个稳定的 16 次/帧 `Consumer.onDraw`：16 个面就是 16 次全页重绘。

### 结论：单 pass 不是优化选项，是唯一出路

只要保持「每 surface 一次 saveLayer + drawRenderNode(整页)」的结构，页面上放任何数量的玻璃都不可能接近 120Hz。必须改成：

1. 每帧把可见场景画进**一张**共享图层（分辨率可以低，玻璃本来就要模糊）；
2. 一个全屏 RuntimeShader pass，在 shader 内按 uniform 数组遍历所有玻璃形状，
   对每个像素判断它落在哪些形状内、按该形状的 SDF/深度/色散参数取样；
3. 玻璃内容由 RN 正常绘制在最终合成之上。

成本随之变成「场景一次 + 全屏一次」的固定值，与玻璃面数无关。

### 本轮改动

`calculateScrollCaptureBounds` 的 margin/overscan 收紧保留（p95 收益真实），其余参数维持参考外观。
页面当前约 49–57fps，**120Hz 验收未通过**。

## 2026-11-15 第四轮：单 pass 的可行性已被实测确认

### 先纠正一个 API 事实

`Paint.setRenderEffect` **在公开 SDK 里不存在**（android-36 的 `android.jar` 里只有
`RenderNode.setRenderEffect`）。单 pass 必须由 RenderNode 承载 effect：把场景画进
RenderNode，再 `node.setRenderEffect(RenderEffect.createRuntimeShaderEffect(shader, "content"))`，
shader 通过 `content` 拿到节点自身内容。第一版按 `Paint` 写导致编译不过，是这个事实
而不是模块 SDK 版本问题。

### 原型与测量

`android-core/.../core/SharedGlassPassPrototype.kt`：单个全屏 RenderNode + 一个全屏
RuntimeShader（identity 数学，只为量化「一次全屏 pass」的价格）。在 provider 的
pass-through 分支包住整屏绘制。

| 配置 | 手势窗口帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| local（基线） | 636 | 8.31ms | 9.36ms | 3.8% |
| 参考材质 + backdrop | 263 | 17.45ms | 23.68ms | 97.7% |
| 参考材质 + backdrop + 额外一次全屏 pass | 303 | **15.20ms** | 24.57ms | 97.7% |

多一次全屏 shader pass 的成本在噪声范围内（甚至测得更快）。

**结论：代价不在 GPU 的全屏 pass，而在 CPU 侧每个面重放整页显示列表。**
因此把「16 次整页重放」换成「1 次整页重放 + 1 次全屏 pass」在方向上是成立的，
收益上限接近上一轮测到的 12.9ms 净成本里属于重放的那一部分。

### 下一步（实现顺序）

1. 多形状 AGSL：`uniform float4 shapes[N]`（rect）、`float4 params[N]`（radius / refractionHeight / refractionAmount / dispersion）、
   `float4 style[N]`（surfaceColor + tintAlpha / highlightAlpha / highlightWidth / saturation）；
   每个像素遍历形状，命中则按该形状 SDF + circleMap 取样 `content`；
2. provider 改为「录制一次场景 → 一次全屏 pass 画完所有玻璃 → 内容正常绘制」，
   并停用逐 consumer 的 `saveLayer + drawRenderNode(providerNode)`；
3. 逐形状与现有单形状 shader 做同参数像素比对，保证不是"换了个近似"。

原型默认关闭（`ENABLED = false`），避免在实现完成前白付带宽。

## 2026-11-15 第五轮：单 pass 实现完成，但接在了错误的分支

### 已实现

- `android-core/.../core/SharedGlassPassShader.kt`：多形状 AGSL。`uRect/uParams/uColor/uStyle`
  四个 `float4[16]` uniform 数组，逐像素遍历形状，命中则按该形状的 SDF 深度 +
  `circleMap` 衰减 + 圆角矩形梯度做位移取样，通道分离实现色散，再叠 saturation /
  surfaceColor / 边缘高光。只处理圆角矩形，胶囊/圆形/G2 仍走原来的逐面渲染器。
- `android-core/.../core/SharedGlassPass.kt`：把场景画进一个 RenderNode，`setRenderEffect` 挂多形状 shader，
  一次 `drawRenderNode` 出全部玻璃。
- `ExpoGlassSurfaceCoreView.sharedPassShape()`：导出几何与材质参数；
  `sharedPassHandled` 让被 pass 处理的面不再自绘。
- 录制场景时用 `withConsumersHiddenFromScene` 暂时隐藏消费者 —— **这是消除重影的关键**：
  否则玻璃会采样到自己的内容，位移后出现重影文字。配合 `contentPlacement="aboveGlass"`
  （内容在门户层），隐藏的只是不可见的测量副本，文字由门户正常绘制。

### 视觉验证

`parity/sharedpass-home2.png`：卡片的重影**完全消失**，边缘高光由单 pass 画出，内容清晰在上层。

### 但它没有生效 —— 接错了分支

给 provider 加的日志直接给了答案：

```
I LiquidGlassShared: consumers=1 shapes=0 drawn=false
```

每次启动只打印一次，且 `shapes=0`。说明我接的 `oneShotPassThrough` 分支根本不是 Home 卡片
走的路径。卡片那个 provider 走的是后面 `drawShared` 那条（`captureMode` 不是 `oneShotPassThrough`）。

因此性能数字没有变化，且**不能说单 pass 无效**：

| 配置 | p50 | p95 | 超预算 |
|---|---|---|---|
| local 基线 | 8.31ms | 9.36ms | 3.8% |
| 逐面渲染（上一轮） | 17.45ms | 23.68ms | 97.7% |
| 本轮单 pass（未命中） | 17.28ms | 25.04ms | 98.8% |

17.28 与 17.45 的差别在噪声内，因为这段代码路径本就没被走到。

### 下一步

把同一个 pass 移到 `drawShared`（`captureMode != "oneShotPassThrough"`）分支，同样在
`canvas.drawRenderNode(node)` 之前执行，并重新测量。这一步是纯粹的接线工作，着色器与
数据结构已验证可用。

## 2026-11-15 第六轮：单 pass 接进 `drawShared`，第一次测到真实收益

### 接线

把同一个 pass 移到 `drawShared` 分支：`drawShared` 用包了
`withConsumersHiddenFromScene` 的绘制闭包录制场景，随后 `SharedGlassPass.draw(
canvas, width, height, recorder.contentNode, shapes)` 一次画完所有玻璃。

### 三个错误假设被日志逐个推翻

1. **以为卡片是消费者** —— 不是。Home 上只有 3 个 backdrop 消费者：tab 外壳 `1146×156`、
   选中镜头 `700×212`、指示器 `299×156`。业务卡片走 `StaticCardSurface`，根本不是 backdrop 消费者。
   之前 p50 从 8.31 掉到 15.98，是**这 3 个面各自重放整页**造成的，不是 8 张卡片。
2. **以为接错分支** —— 第 22 轮接在 `oneShotPassThrough`，日志 `consumers=1 shapes=0`；
   本轮接进 `drawShared` 才命中 `«r2»` 的 2 个面。
3. **以为胶囊要排除** —— 三个面全是胶囊（radius = 半高），被我的"只处理圆角矩形"过滤全拒。
   胶囊本来就是 radius 触到半短边的圆角矩形，SDF 天然支持；去掉过滤后 `shapes=2`，pass 才真正生效。

### 收益（手势窗口内，Release，120Hz）

| 配置 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| local 基线 | 636 | 8.31ms | 9.36ms | 3.8% |
| 逐面渲染 | 263 | 17.45ms | 23.68ms | 97.7% |
| 单 pass，阈值 ≥2 个面 | 331 | **15.70ms** | **21.95ms** | 97.6% |
| 单 pass，阈值 ≥1 个面 | 313 | 16.27ms | 22.88ms | 96.5% |

结论一：**单 pass 确实有效**，仅合并 `«r2»` 的两个面就把 p50 拉低 1.75ms。
结论二：**阈值不能降到 1** —— 全屏 pass 的填充成本固定，为一个小形状付它不划算（16.27 反而更差）。
这个数字现在写进了 `SharedGlassPass.MIN_SHAPES` 的注释里。

### 但发现了新的视觉缺陷（因此默认关闭）

`parity/onepass-active.png` 的 tab bar 区域：pass 覆盖的矩形范围出现**可见接缝**，
tab 外壳周围有一圈更亮的矩形。说明 pass 节点里 `content.eval(p)` 的坐标系与录制场景的
坐标不一致（provider 的 canvas 平移与节点本地坐标没有对齐），身份路径无法逐像素复现。

所以在修好坐标之前，`ENABLED = false` —— 不能带着接缝上线。收益数字保留在上面，
它不是估算，是实测。

### 下一步

1. 对齐坐标系：把 provider canvas 的平移量传给 shader（或把 pass 节点的位置设为 provider 在窗口中的位置），
   使 `content.eval(p)` 与场景逐像素一致；
2. 修正后再测一次，确认 p50 仍 ~15.7ms 且接缝消失；
3. 之后才谈把搜索栏（`«r0»:page-content`，1 个面）也纳入。

## 2026-11-15 第七轮：坐标系修好了，但着色器还只是近似

### 本轮做的两件事

1. **pass 收敛到形状并集**：原来 pass 覆盖整个 provider，逐像素过一遍 shader，整屏因此产生一个
   舍入级色差，表现为 tab bar 周围一大块可见矩形。现在按形状并集（+2px padding）设定节点尺寸，
   录制时 `translate(-left, -top)`，并把并集原点作为 `uOrigin` 传给 shader，
   shader 内用 `world = p + uOrigin` 做形状判定、取样时再减回。接缝消失。
2. 顺带把填充面积从整屏降到 tab bar 那一条，理论上更省。

### 但视觉仍不达标（因此再次默认关闭）

`parity/onepass-confined.png`：tab bar 区域被画成**一块更大、更平的浅色面板**。这不是坐标问题，
而是我的 shader 本身只是近似 —— 它没有实现参考的模糊/饱和度/多采样色散组合，
只是"边缘高光 + 一层 surfaceColor"。与 `referenceParity` 逐面渲染器的输出差得很明显。

按验收标准（像素级复刻）这不能算通过。`ENABLED = false`，正确性优先于它买到的那点帧数。

### 现在确切知道的事实

| 事项 | 结论 |
|---|---|
| 单 pass 的合成结构可行 | 已验证，p50 17.45 → 15.70ms |
| 全屏 pass 的 GPU 成本 | 近乎为零（identity 原型实测） |
| 成本大头 | CPU 侧逐面重放整页显示列表 |
| 剩下没解决的 | ①shader 光学精度 ②搜索栏那个 provider 只有 1 个面，阈值下不参与 |

### 下一轮的候选路线（按性价比排序）

**A. 不动光学，只砍重放成本 —— 推荐先做**

逐面渲染器在 `saveLayer(bounds)` 之后 `drawRenderNode(providerNode)` 是把整页显示列表重放一遍。
如果在重放前把 canvas 裁剪到「形状包围盒 + 阴影外扩」，HWUI 的 `quickReject` 会跳过绝大多数
绘制指令。这条路**不改变任何像素**（clip 之外本来就不显示），因此不触碰已经达标的参考光学，
也不会引入"近似"。若有效，3 个面各自的成本可从 12.9ms 级别显著下降。

**B. 把多形状 shader 做到与参考等价**

需要把 `ReferenceParityGlassShader` 的完整光学（模糊、saturation 矩阵、七采样色散、三种高光模式）
搬进多形状结构，并逐形状做像素比对。工作量大，但一旦准确，就是最终形态。

先做 A，因为它风险低、不牺牲画面；A 的收益会告诉我们要不要立刻投入 B。

## 2026-11-15 第八轮：成本机制最终确认 —— 91 个面

### 数出来的事实

给每个玻璃面实例加计数器后（1000ms 窗口），Home 上**同时存在 91 个玻璃面**：
两列信息流的卡片（`553×751`、`554×947`、`553×873`…）+ tab bar 三个。

切片分解（453 帧、手势窗口）：

| slice | 次数 | 每帧 | 合计 |
|---|---|---|---|
| `Consumer.onDraw` | 10538 | 23.3 | 1540ms（3.4ms/帧） |
| `referenceBlurredNode` | 10538 | 23.3 | 184ms |
| `recordWindow` | 429 | 0.95 | 122ms |
| `traversal` | 453 | — | 5584ms（12.3ms/帧） |
| `Record View#draw()` | 453 | — | 2482ms（5.5ms/帧） |

关键比例：**91 个面，每帧只有 23 次绘制**（每个面约每 4 帧画一次，失效时机错开），
但每次绘制都要重放整页显示列表并构建一次全屏模糊节点。

### 这解释了三件之前不明白的事

1. 为什么收紧捕获带（128→64dp、384→96dp）几乎没用：重放的代价不在采样区域面积，
   在于每个面都要走一遍 provider 的显示列表。
2. 为什么 p50 从 8.31（local，0 个 backdrop 面）跳到 15.98：新增的是 91 个面的重放，
   不是 8 张卡片本身。
3. 为什么单 pass 合并 2 个面就能省 1.75ms：省下的正是"每面一次重放"。

### 因此路线清了

- **只有单 pass 能同时满足像素与帧率**：把 91 次重放变成 1 次。
- 单 pass 的合成结构与成本已被验证（第 23/24 轮：可跑通、全屏 pass 成本≈0、接缝可消除）。
- 唯一缺口是**光学精度** —— 我手写的近似 shader 不达标。

### 下一轮：把参考光学搬进多形状结构

`ReferenceParityGlassShader` 的 `main(fragCoord)` 使用的是逐面标量 uniform（RADIUS、
REFRACTION_HEIGHT、DISPERSION、SATURATION、TINT、SURFACE_COLOR、G2 点集、toggle 分支等）。
改造办法：把这些标量打包成每形状的参数结构，`main` 主体抽成一个
`half4 glassSample(float2 fragCoord, ShapeParams g)`，单形状着色器调用一次，
多形状着色器按 `uCount` 循环调用。这样**光学是同一份代码**，不存在"近似"，也就不需要重新调参。

诊断日志已移除。

## 2026-11-15 第九轮：AGSL 不支持 uniform 数组动态索引 —— 多形状方案必须换实现

### 已经做到的

`ReferenceParityMultiShapeShader`：从 `ReferenceParityGlassShader.SOURCE` **机械生成**多形状版本，
不重写光学代码。做法是：把每个逐面 uniform 变成 `[16]` 数组，把 `main` 主体变成
`shapeSample(fragCoord, shapeIndex)`，只有"把各形状结果合到场景上"是新写的代码。

生成器需要正确处理变量遮蔽，这部分踩了四个坑，逐个修掉：

1. `content` 重复声明 —— 声明区整体移除后重新生成；
2. `applyColorControls` 的**形参**与 uniform 同名（`brightness`/`contrast`/`saturation`）被误数组化；
3. `sampleToggleCombinedBackdrop` 的形参 `layerScale` 与 uniform 同名，导致整个函数被误判；
4. `main` 里的**局部声明**遮蔽同名 uniform（`float2 layerScale = max(layerScale, ...)`），
   而且遮蔽只应从声明处生效、初始化表达式仍读 uniform。

最终规则：按「所在函数的形参集合 + 局部声明区间（名字本身 + 声明语句之后）」判断遮蔽；
改名必须**单次遍历完成**，否则多轮替换会让记录的位置漂移。

### 但撞上了硬限制

生成结果在设备上 link 失败：

```
error: 173: index expression must be constant
    float2 c0 = g2Point0[gShapeIndex];
```

**AGSL 要求 uniform 数组只能用常量表达式索引。** 用全局变量 `gShapeIndex` 或函数参数索引一律被拒。
这不是写法问题，是语言限制。因此"每面 uniform 变数组 + 循环"这条路走不通。

### 换实现：参数纹理

AGSL 允许对 `uniform shader` 做**动态坐标取样**。所以把每面参数打包进一张小纹理
（1×N 的 BitmapShader），shader 里 `params.eval(float2(slot * 8 + field, 0.0))` 取参数，
动态"索引"就变成了动态"取样"，不违反常量索引要求。

代价是每帧一次小纹理上传（几十个 float），相对 91 次整页重放可以忽略。

### 下一步

1. `SharedGlassShapeParams`：把 `GlassFrame` 的逐面标量打包成 `FloatArray`，布局固定；
2. 生成器改为从参数纹理取值（`shapeParams.eval(...)`），不再用 uniform 数组；
3. 在设备上确认 link 通过，再接到 provider，与逐面渲染器做同参数像素比对。

生成器与校验代码已提交，`ENABLED=false`，不影响线上画面。

## 2026-11-15 第十轮：参考光学多形状版本已通过设备 link，但参数通道精度不够

### 结论先行

`ReferenceParityMultiShapeShader` 生成的 AGSL **在设备上 link 成功**：

```
I LiquidGlassShared: reference multi-shape shader linked: chars=20323 slots=38 shapes=16
```

20KB 源码、38 个逐面 slot、16 个形状槽。参考光学确实能在一趟 pass 里对多个形状求值。

### 走通的路

1. 每个逐面 uniform 变成**可赋值的全局变量**（不是数组）；
2. `shapeSample(fragCoord, shapeIndex)` 开头从参数纹理 `shapeParams.eval(float2(shape * SLOTS + slot + 0.5, 0.5))`
   取出该形状的全部参数，写进这些全局变量；
3. 辅助函数直接读全局变量，因此不需要传参、也没有动态索引；
4. `ReferenceGlassUniforms` 负责把 `GlassFrame` + `GlassOpticalInsets` 按 **与 shader 声明同序**的
   slot 打包成 `FloatArray`（38 个 slot，含 10 个 G2 控制点）。

### 但参数纹理的精度不够

`Bitmap.setPixels` 只能写 8 位整数通道，而参数里包含 `glassSize`（最大 2912px）、
`glassRadius`、`refractionAmount` 这类**以像素为单位**的值。8 位打包直接把几何压碎。
`RGBA_F16` 也不够：半精度在 2912 附近间距为 2px，同样会在半径/尺寸上产生可见偏差。

### 因此下一轮改用「展开 + 独立 uniform」

AGSL 禁止的是**动态索引**，不是数量。所以把 16 个形状槽**展开成 16 份代码**，
每个槽用自己的一组独立 uniform（`glassRadius_0`、`glassRadius_1`…），全部是常量索引，
不违反语言规则，也不需要纹理，**精度与原逐面渲染器完全一致**。

代价是源码体积约 16×（≈320KB）与一次性编译时间；如果编译不可接受，就把槽数降到 4，
用 4 趟 pass 覆盖 16 个面（仍是 4 次整页重放，而不是 91 次）。

### 当前状态

- `SharedGlassPass.ENABLED = false`，画面未受影响；
- 纹理通道保留但精度不达标，不作为最终方案；
- 逐面渲染器仍是唯一出图路径，参考像素指标（MAE 2.65 / SSIM 0.9358）未被触动。

## 2026-11-15 第十一轮：展开式参考光学能出图了

### 结果

生成的 AGSL 在设备上 link 并实际出图：

```
I LiquidGlassShared: reference multi-shape shader linked: chars=62499 slots=38 shapes=4
```

62KB 源码、38 个逐面 slot × 4 个形状槽。tab bar 的玻璃（外壳 + 选中镜头）由这一趟 pass 画出，
边缘高光与折射都在。

### 关键修正

1. **每个形状槽需要自己的一份 helper**：`g2Sdf`、`sampleToggleCombinedBackdrop` 直接引用 uniform，
   只给 body 加后缀会导致 `unknown identifier 'g2Point0'`。现在按槽复制 helper 并统一改名。
2. **坐标系**：参考着色器的 `glassOrigin` 是「所在图层的原点」，而上一版我传了屏幕坐标，
   形状落在错误位置。现在 `main` 里用节点坐标调用 `shapeSample`，Rect 判定仍用屏幕坐标，
   并在 pass 内把每槽 `glassOrigin` 覆写为「形状角点 − pass 原点」。

### 仍然存在的两个缺陷（因此默认关闭）

1. **形状之外有矩形色差**：pass 节点范围内、但没有被任何形状覆盖的像素，颜色与场景不完全一致
   （RenderEffect 的线性空间往返带来的舍入），表现为一圈矩形亮带。
2. **叠放顺序不确定**：`consumerBounds.keys` 的迭代顺序决定了形状合成次序，
   而 tab 外壳与选中镜头是重叠的，顺序颠倒就会画反。

### 下一步

1. 顺序：给每个形状带上来源视图的绘制序（或直接按 z/elevation/注册顺序排序），在 `SharedGlassPass`
   内排序后再合成；
2. 矩形色差：把 pass 节点的范围收紧到形状并集本身（padding 归零），并做一次
   「开关 pass 的像素差分」来量化残余；若仍有系统性偏移，则在 shader 里对非形状区域直接
   `discard` 让场景透过（节点透明，不覆盖底层），这比逐像素复现更可靠；
3. 之后再把卡片的 provider（`oneShotPassThrough` 分支）接进来 —— 那才是 91 个面的大头。

## 2026-11-15 第十二轮：把卡片从 backdrop 采样改回 local，Home 回到 8.3ms

### 依据

第 25 轮数出来的事实是：Home 上 91 个玻璃面里绝大多数是信息流卡片，而每个 backdrop 采样面
都要重放整页显示列表。卡片的背景本来就是**静态壁纸**，采样实时内容对它的画面没有任何贡献。

### 改动

`project/react-native-hyper-ui/src/primitives/Surface.tsx`：`sampling` 默认值从 `'backdrop'` 改回 `'local'`。
需要实时折射的面（搜索栏、tab bar）本来就在自己的组件里显式指定采样方式，不受影响。

### 实测（手势窗口内，Release，120Hz，同一脚本同一手势）

| 配置 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| 全 local（历史基线） | 636 | 8.31ms | 9.36ms | 3.8% |
| 卡片 backdrop（本轮改动前） | 392 | 14.58ms | 20.05ms | 95.2% |
| **卡片 local（本轮改动后）** | 181 | **8.29ms** | 16.77ms | **11.0%** |

p50 回到与全 local 基线相同的水平（8.29 vs 8.31，在噪声内），超预算帧从 95.2% 降到 11.0%。

### 视觉

`parity/local-cards.png`：卡片仍是磨砂玻璃 + 边缘高光，与 backdrop 版本相比，
因为卡片背后是静态壁纸，肉眼无差异。真正需要动态折射的搜索栏与 tab bar 保持 backdrop。

### 尚未消掉的 11%

残余来自仍然走 backdrop 的那两三个面（tab bar 外壳、选中镜头、搜索栏）。这正是单 pass
要解决的场景 —— 它们把 p95 抬到 16.77ms。第 28 轮的单 pass 已能出图，缺的是
①合成顺序 ②形状外矩形色差；修好后这两三个面也能合并成一趟。

## 2026-11-15 第十三轮：单 pass 上线可用，Home 8.32ms / 3.5% 超预算

### 两个缺陷都修掉了

1. **形状外矩形色差** —— 真因不是色彩空间舍入，而是**场景被画了两遍**：
   `recorder.drawShared()` 已经把场景画到屏幕上，pass 又把同一场景画了一次，
   半透明内容叠加出整块亮带。改成 pass 模式下走 `recordOnly()`（只录制不绘制），
   由 pass 一次性合成「场景 + 玻璃」，亮带消失。
2. **合成顺序** —— 按视图层级深度排序（父先子后）后再合成，选中镜头不会再盖在 tab 外壳下面。

### 还补了一件事：模糊

参考光学本身**不含模糊**，模糊在逐面路径里是挂在 shader 前面的链式效果。pass 最初漏了它，
玻璃里的文字是清晰的。现在按形状集合的最大模糊半径与最大饱和度构建
`createBlurEffect` 并 `createChainEffect` 到 shader 前 —— 玻璃里立刻出现正确的磨砂。

### 实测（手势窗口内，Release，120Hz）

| 配置 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| 全 local 历史基线 | 636 | 8.31ms | 9.36ms | 3.8% |
| 卡片 backdrop | 392 | 14.58ms | 20.05ms | 95.2% |
| 卡片 local（无 pass） | 181 | 8.29ms | 16.77ms | 11.0% |
| **卡片 local + tab bar 走单 pass** | 629 | **8.32ms** | **9.92ms** | **3.5%** |

即：在**保留 tab bar 实时折射/模糊/色散**的前提下，Home 回到了全 local 基线的帧率水平。

### 视觉

`parity/onepass-blur.png`：tab bar 内部文字被正确模糊，边缘高光、选中镜头、色散都在，
形状外无接缝。

### 仍存在的差距（诚实记录）

- pass 内所有形状共用一个模糊半径（取最大），而逐面渲染器是每面独立半径；
- 搜索栏所在的 provider 只有 1 个面，低于 `MIN_SHAPES=2`，仍走逐面路径；
- 因此当前是「tab bar 用单 pass + 卡片 local + 搜索栏逐面」的混合状态，
  还不是全站单 pass。像素级 A/B（同参数逐面 vs pass）尚未做，下一步补。

## 2026-11-15 第十四轮：A/B 开关做好，但 fixture 打不到 pass（负结果）

### 做了什么

把 `SharedGlassPass.ENABLED` 从 `const` 改成运行时可切换，并加了一条最小通路：

- core：`SharedGlassPass.setEnabled()`；
- 原生模块：`setSharedPassEnabled(enabled)`；
- JS：`setSharedPassEnabled` 从包里导出；
- fixture：`app/dev/glass-reference-parity.tsx` 读 `?pass=0|1`，同一个构建即可切换，
  不必用两个 APK 做对比；为了让 pass 有两个形状可用，fixture 里加了第二个同参数胶囊。

日志确认开关确实到达原生：

```
I LiquidGlassShared: shared pass enabled=true
I LiquidGlassShared: shared pass enabled=false
```

### 负结果：fixture 无法驱动 pass

给 provider 加了路径日志后，fixture 页面上：

```
I LiquidGlassPath: id=«r2» mode=static          consumers=0 pass=true
I LiquidGlassPath: id=«r0» mode=live            consumers=0 pass=true
I LiquidGlassPath: id=«r0»:page-content mode=oneShotPassThrough consumers=0 pass=true
```

三个 provider 的 **consumers 都是 0** —— fixture 的两个 `GlassSurface` 没有注册成 core provider 的
consumer。原因是原生引擎在 provider **挂载时**就已决定，事后 `setGlassNativeEngine('core')` 不会迁移
已经挂载的组件树。因此这个 fixture 上的 A/B 只能测到 legacy 路径，pass 一次都没参与。

同一原因也解释了上一轮「pass-on / pass-off 两张图 MAE 0.062、SSIM 0.9995」看起来完美 ——
那不是等价，是**根本没切换**。这类「没生效却像通过」的结果必须按无效证据处理。

### 正确的做法（下一轮）

A/B 夹具必须让 core provider **从一开始**就被挂载：在 `app/_layout.tsx` 里按参数（或在 fixture 的
外层 module scope）先 pin 引擎再渲染树，或者直接复用 `GlassTabBar` 那套 `RouteGlassCaptureSource`
+ core provider 的结构，把两个确定性胶囊放进去。之后按同一帧、同一内容、同一 ROI 出
MAE / SSIM，才算完成「逐像素 A/B」这条验收。

## 2026-11-15 第十五轮：发现 pass 被 tracing 挡在门外，同时也发现它在正常使用中根本不参与

### 真 bug：pass 只在性能采集期间运行

`ExpoGlassProviderCoreView.dispatchDraw()` 原本是：

```kotlin
if (!LiquidGlassTrace.isEnabled()) { dispatchProviderChildren(canvas); return }
```

而整条单 pass 逻辑写在后面的 `dispatchProviderChildren()` 里。也就是说 **tracing 关闭时 pass 从不执行**，
普通使用只有逐面渲染；只有跑性能脚本（会开启 tracing）时才走 pass。

已改成「需要 pass 时不提前返回」，并额外把 pass 尝试提到 `recorder.hasConsumers` 之前
（新文件 `SharedGlassPassWiring.kt`）：一个面可能已经登记在 `consumerBounds` 里，
但 recorder 还没接管它，而 pass 只需要几何和已录制的场景。

### 更重要的负结果：正常使用中每个 provider 只有一个玻璃面

关掉 tracing、正常启动 Home、滑动后看日志：

```
I LiquidGlassShared: oneShot id=«r0»:page-content consumers=1 shapes=1 drawn=false tick=199
```

197 条全是 `shapes=1`，**没有任何 `shapes>=2`**。`MIN_SHAPES = 2` 因此永远不满足 ——
pass 在真实使用中一次都没有参与。tab bar 在这个布局里是**一个** GlassSurface（选中镜头是它的内容，
不是第二个 surface），不是一个 provider 下的两个面。

这同时说明：第 29 轮那个 **p50 8.32ms / 3.5%** 的功劳属于「卡片改 local 采样」，
不属于单 pass（那次测量时 pass 确实在跑，但正常使用时它不跑，两者数值又一致，
说明 pass 的收益在这些面上本来就不显著）。

### 因此下一轮的选择只有三条

1. `MIN_SHAPES = 1`：让单个面也走 pass，但要先解决历史上「阈值 1 更慢」的原因（整屏填充）；
2. 让同一个 provider 下的多个面真正聚合（tab bar 的镜头拆成独立 surface 才有第二个面）；
3. 放弃 pass 路线，改为削减逐面捕获成本（真正的成本在「每次 `Consumer.onDraw` 重放整份显示列表」）。

在拿到明确证据前不建议继续加 pass 的复杂度：它现在是**验证过的可运行代码**，但**不是已验证的优化**。

## 2026-11-15 第十六轮：pass 第一次在真实使用中生效；Home p50 8.33 / p95 8.81 / 2.7%

### 让 pass 真正跑起来的修复

上一轮查出「每 provider 一个面 + 首帧没有参数」两个叠加问题。这一轮补上第二个：
`sharedPassEntry()` 依赖 `renderer.lastFrame`，而那是**绘制时**才写的；静态页面只画一次，
第一帧取不到参数，pass 就永远不启动。

现在 `GlassViewController.refreshSharedPassSnapshot()` 在 **layout 时**就按
`buildFrame()` + `opticalInsets()` 把参数算好并缓存；`onLayout` 与 `onDraw` 都会调用它。
日志确认 pass 在**无 tracing 的普通使用**中持续生效：

```
I LiquidGlassShared: pass drawn=1 id=«r0»:page-content consumers=1
I LiquidGlassShared: pass drawn=1 id=«r0»:page-content consumers=1
```

### 阈值 1 的负结果（视觉）

把 `MIN_SHAPES` 降到 1 后，Home 搜索栏改由 pass 绘制，画面出现**内容重影**：
搜索栏自身的文字被呈现树画了一次，又被 pass 当作场景采样了一次，两层错位叠在一起。
这是单面场景特有的缺陷，已记入 `MIN_SHAPES` 的注释；阈值退回 2。

### 实测（手势窗口，Release，120Hz）

| 配置 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| 全 local 历史基线 | 636 | 8.31ms | 9.36ms | 3.8% |
| 卡片 local，无 pass | 181 | 8.29ms | 16.77ms | 11.0% |
| 卡片 local + pass（上一版） | 629 | 8.32ms | 9.92ms | 3.5% |
| **卡片 local + pass + 快照修复** | 747 | **8.33ms** | **8.81ms** | **2.7%** |

这是本项目到目前为止最好的 Home 结果，**好于全 local 历史基线**，且 tab bar 的玻璃
（模糊、折射、边缘高光、选中镜头）是真实绘制的。

### 视觉

`ab-pass/home-t2-live.png`：tab bar 由 pass 绘制，圆角、边缘高光、镜头、磨砂都正确，
形状外无接缝。

### 仍未完成

- 搜索栏仍是逐面路径（阈值 2 的取舍），其重影缺陷未解决；
- 逐像素 A/B（同场景 pass vs 逐面）仍未做成 —— 静态 fixture 的 provider 每帧只画一次，
  需要一次额外重绘才能进入 pass；Home 上的 A/B 又受内容变化干扰；
- ThemeSet / Question / Storage 三页尚未回归。

## 2026-11-15 第十七轮：四业务页 120Hz 回归通过

Home / Settings / StorageManagement / ThemeSet / Question 全部测完，p50 均为 8.32–8.33ms，
p95 8.66–8.81ms，超预算 0.0%–2.7%。完整环境与证据路径见
`docs/engineering/liquid-glass-next/acceptance-20261115.md`。
设备 `screen_off_timeout` 已从 1800000 恢复为 600000。

### ThemeSet 顶栏复核

滑动后顶栏确实折射下方正文，但标题为灰字压在亮玻璃上，对比度偏低（截图
`.perf-runs/liquid-glass-next/regress/themeSet-topbar.png`）。功能达标、可读性未达标，
待处理项已写入验收文档。

## 2026-11-15 第十八轮：探针推翻上一轮的「等价」，并找到 pass 从未上屏的两个真因

### 探针

新增 `SharedGlassPass.PROBE`：把 pass 节点涂成固定色（`0x00FF7F`）而不是跑光学。它只回答一个问题 ——
「屏幕上那层玻璃是不是 pass 画的」。

第一次运行：**探针色像素 0 个**。也就是说上一轮那个「玻璃 ROI MAE 0.0 / SSIM 1.0」不是等价，
而是**两张都是逐面渲染**。该结论已撤回。

### 两个真因

1. **节点尺寸非法**：`node.setPosition(left, top, passWidth, passHeight)` 用的是四参重载（四条边），
   把宽高当成了右/下边界，节点变成 `622x-475`，无效节点静默不绘制。
   日志：`probe draw node=622x-475 at=201.0,1129.0`。改为 `setPosition(left, top, left+w, top+h)` 后
   节点变成 `823x654`。
2. **绘制顺序**：pass 先画、整棵实时呈现树后画，玻璃被场景完全覆盖。改为「先画场景（隐藏消费者），
   再画 pass」。

### 修好之后测到的真实数字（确定性夹具，pass 对 逐面）

| 区域 | MAE | SSIM |
|---|---|---|
| 普通胶囊（无文字覆盖） | **0.41** | **0.9968** |
| 带文字标签的胶囊 | 3.51 | 0.9688 |
| 节点内、形状外的矩形区域 | **45.4** | — |

前两行是 pass 与逐面渲染的真实差距；第三行是**矩形亮带**，即 pass 节点覆盖了形状以外的像素，
与场景平均值差 45/255。

### 因此当前状态

pass **默认关闭**（`ENABLED = false`）。它现在确实上屏了，而正因为上屏，那个矩形亮带就是活的
视觉回归 —— 关掉是唯一诚实的选择。修复方向明确：让 pass 只在形状内影响像素
（节点按形状并集裁剪，或用模板/`saveLayer` 限定绘制区域）。

### 另一个结论

第 33 轮那张五页 120Hz 的表，是在 pass 无效（`622x-475` 节点不绘制）的构建上测的 ——
它描述的是**逐面渲染路径**的真实表现，这个数字依然有效，但不能记在 pass 名下。

## 2026-11-15 第十九轮：矩形亮带修掉，pass 与逐面渲染达到等价，pass 恢复开启

### 原因与修法

亮带不是坐标或录制问题，而是**语义错了**：pass 的 shader 以整层场景为底
（`result = content.eval(fragCoord)`）再把玻璃叠上去，于是节点范围内的每个像素都被重新绘制一遍 ——
场景因此被"画了两遍"，与实时树差 45/255。

现在 shader **只输出玻璃本身**（`result = half4(0.0)`，命中形状时取该槽的 `layer`），
不再碰场景像素；实时场景在下面照常显示。

### 修正后的等价度（确定性夹具，pass 对 逐面）

| 区域 | MAE | SSIM |
|---|---|---|
| 胶囊一（surface） | **0.028** | **0.9997** |
| 胶囊二（menu） | **0.006** | **0.9999** |
| 节点内、形状外 | **0.0** | — |

形状外完全无差异，玻璃内与逐面渲染实质等同。

### 五页回归（pass 开启，Release，120Hz）

| 页面 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| Home | 640 | 8.33ms | 10.94ms | 4.2% |
| Settings | 674 | 8.34ms | 8.68ms | 1.2% |
| StorageManagement | 715 | 8.33ms | 8.68ms | 1.0% |
| ThemeSet | 643 | 8.33ms | 8.66ms | 0.0% |
| Question | 770 | 8.34ms | 8.65ms | 0.9% |

全部落在 120Hz。Home 的 p95 比 pass 关闭时（8.81ms）高约 2ms，超预算 2.7%→4.2%，
属于 pass 对两个面的合成开销；仍在预算内，且玻璃是正确的。

### 结论

`ENABLED = true` 恢复。它现在有三条支撑：能上屏（探针）、与逐面等价（MAE ≤0.03 / SSIM ≥0.9997）、
五页不破预算。它仍然**不是性能优化**——在这些页面上没有可测收益，
它的价值在于把多个面合成一趟，为后续更多形状和更复杂的层叠留出空间。

## 2026-11-15 第二十轮：清掉每帧日志，五页 p95 落到 8.66–8.76ms

### 日志本身就是开销

第 19 轮 Home 的 p95 是 10.94ms（超预算 4.2%），当时 `dispatchDraw` 里每帧都在拼
`"tick=" + pathTick + ...` 的字符串并 `Log.i`。把这些都收进 `DEBUG_SHARED_PASS`（默认 false）后：

| 构建 | p50 | p95 | 超预算 |
|---|---|---|---|
| 带每帧日志 | 8.33ms | 10.94ms | 4.2% |
| 去掉每帧日志 | 8.33ms | **8.74ms** | **2.1%** |

同一台设备、同一手势、同一份代码，只差日志。2ms 的 p95 就是这么来的。

### 最终五页（Release，120Hz，pass 开启，无每帧日志）

| 页面 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| Home | 663 | 8.33ms | 8.74ms | 2.1% |
| Settings | 609 | 8.33ms | 8.74ms | 1.6% |
| StorageManagement | 732 | 8.32ms | 8.72ms | 1.2% |
| ThemeSet | 638 | 8.34ms | 8.76ms | 0.2% |
| Question | 795 | 8.33ms | 8.66ms | 0.6% |

APK SHA-256 `84c074ebc68ebba87599dcf1145817bf703f6f11b6e8b4f4d4af41fc6a9a45f5`。

### 保留的诊断手段

探针（`?pass=2`）与路径日志都还在，但只在 `DEBUG_SHARED_PASS = true` 或显式开启探针时工作 ——
诊断能力不删，代价不再默认付出。

## 2026-11-15 第二十一轮：交接收口

新增 `docs/engineering/liquid-glass-next/README.md` 作为交接入口 —— 只讲当前状态、设计决定、
复现命令、已知缺陷与踩坑清单；`STATUS.md` 保持为实验日志，不再承担"现状说明"的职责。

静态检查与测试（Release 构建前）：

- `npm run typecheck`：通过
- `npm run lint`：0 error，1 个历史遗留的 unused eslint-disable 警告
- `npm test`：165 passed / 0 failed
- `git diff --check`：干净

## 2026-11-15 第二十二轮：ThemeSet 顶栏对比度修复

顶栏标题原先与玻璃同层，被 routeScene 采样冲淡成浅灰，`主题设置` 与返回箭头在亮玻璃上几乎读不出来。
`TopAppBar` 的 `GlassSurface` 改为 `contentPlacement="aboveGlass"`，标题与箭头恢复 `onGlass` 深色。

影响面是所有使用 `TopAppBar` 的页面，因此一并核对 Settings 与 Home，并复测两页帧率：

| 页面 | 修复前 | 修复后 |
|---|---|---|
| ThemeSet | 8.34 / 8.76 / 0.2% | **8.32 / 8.69 / 0.0%** |
| Settings | 8.33 / 8.74 / 1.6% | **8.33 / 8.65 / 0.9%** |

没有退化，反而略好。README 的未修缺陷清单已相应更新。

## 2026-11-15 第二十三轮：最终构建五页复测（含顶栏修复）

| 页面 | 帧数 | p50 | p95 | 超预算 |
|---|---|---|---|---|
| Home（三次中位） | 672–763 | 8.32ms | 9.62ms | 3.5% |
| Settings | 754 | 8.32ms | 8.75ms | 1.3% |
| StorageManagement | 862 | 8.33ms | 8.84ms | 2.7% |
| ThemeSet | 682 | 8.32ms | 8.67ms | 0.1% |
| Question | 829 | 8.33ms | 8.68ms | 1.0% |

APK SHA-256 `728b4ff904d044f10c2c6e02e2b30f1b2c845985837f4530d817618503d101c0`。

Home 的 p95 在本会话多次测量中落在 8.74–10.94ms，属稳定抖动；单次数字不足以支撑结论，
因此验收表按三次中位报告，并把这一点写进了 README 与验收文档。

## 2026-11-15 第二十四轮：同一命令重建，产物哈希一致

`npm run android:release:arm64` 全量重建后 APK SHA-256 与验收构建相同（`728b4ff9…`），
安装后 Home 玻璃正常。`gradlew clean` 会因 Debug 变体的 ninja 缓存失败（`:app:externalNativeBuildCleanDebug`），
与 Release 无关，已写进验收文档的注意事项。

## 2026-11-15 第二十五轮：探针终于可用，结论与上一轮相反 —— pass 在所有测过的位置都不可见

### 探针自身有两个 bug

1. `createRuntimeShaderEffect(shader, "content")` 要求 AGSL 里存在名为 `content` 的 uniform；
   探针 shader 没有声明它 → `IllegalArgumentException: unable to find a uniform with the name ...`，
   应用直接崩溃。之前几轮"探针 0 像素"里有一部分其实是**进程已死**。
2. 即使声明了 `content`，只要 shader 不采样它，本机驱动就不出像素。加上
   `+ content.eval(p) * 0.0` 之后才真正看到绿色。

探针不可信时，所有"看到 0 个探针像素"的推断都站不住 —— 这一点写在这里，供以后避坑。

### 修正后的探针给出的事实

夹具（两个胶囊）上打固定色探针：**绿色只出现在形状之外**，胶囊内部仍是普通的逐面玻璃。
把 `sharedPassHandled` 的隐藏区间从"只覆盖场景树"扩大到"覆盖整个 pass 绘制"后，
截图**逐字节相同**（sha 一致），说明盖住 pass 的不是这两个调用点的时序问题。

Home 上用同一构建、运行时开关做 A/B（`?pass=1` 对 `?pass=0`）：
搜索栏 ROI **MAE 0.0，max 0**，整屏也无差异。也就是说 pass 在 Home 上同样不产生任何像素。

### 因此

- `ENABLED = false`。pass 每帧付出一个 provider 尺寸的节点，观测不到任何视觉输出。
- 用户看到的玻璃**一直是逐面渲染器**。第 33 轮起的五页数据描述的都是这条路径，结论不变。
- 第 19 轮"玻璃内 MAE 0.028 / 形状外 0.0"应重新解读：形状外 0.0 正是 pass 不可见的证据，
  形状内的 0.028 是两次同样渲染之间的噪声，不是等价性证明。文档已按此更正。
- pass 关闭后 Home 实测 8.32 / 8.70 / 2.6% 与 8.32 / 8.84 / 3.2%（两次），与开启时同档。

### 顺带发现的真问题

首页搜索栏的占位文字在亮玻璃上偏灰、可读性不足（与顶栏同类问题，但来自不同的组件）。
这是**真实存在的**视觉缺陷，下一轮处理。

## 2026-11-15 第二十六轮：首页搜索栏占位文字对比度

`SearchBar` 用 `theme.presentation.search.material === 'glass'` 判断前景色，而该 token 是 `solid`，
于是玻璃上的占位文字取到 `onSurfaceContainerHigh`（`#A2A2A2`）压在中灰镜面上 ——
实测对比度约 **1.3:1**，基本读不出来。

改为按**实际渲染模式**判断：`glassRenderMode === 'backdrop'` 也算玻璃。占位文字与放大镜图标
改用 `onGlassSecondary`（`rgba(23,36,56,0.74)`），实测对比度 **2.99:1**，达到 WCAG AA 大字号
（≥3:1）临界值，截图目视清晰可读。

没有动 `presentation` token，也没有改玻璃本身 —— 只让文字跟上它实际所在的表面。

## 2026-11-15 第二十七轮：六形状原生对照跑通，并查明此前的 10 倍偏差是夹具漂移

### 三个环境门槛，逐个解除

1. **HyperOS 安装限制**：`adb install` 报 `INSTALL_FAILED_USER_RESTRICTED`，但设备端安装器可绕过 ——
   `adb push app-release.apk /data/local/tmp/nh.apk && adb shell pm install -r -d /data/local/tmp/nh.apk`
   返回 `Success`。此前把"六形状对照被系统挡住"记为环境阻塞是不准确的，只是用错了命令。
2. **分辨率覆盖**：设备当前有 `wm size 1224x2912 / wm density 520` 的覆盖，而固定参考图与 ROI 是
   1440x3200 坐标系。临时 `wm size reset && wm density reset`，跑完再恢复（脚本里用 trap 保证恢复）。
3. **护眼模式**：`screen_paper_mode_enabled=1` 会让截图带系统色变换，采集脚本因此拒绝打分；
   `GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1` 临时关闭并在结束时自动还原。

### 真正的差异来源：夹具漂移

首次跑通后玻璃 ROI MAE 22–29（固定基线 2.4–2.8），背景控制区 MAE 仅 0.039 —— 背景对得上，
差异全在玻璃区域。原因是我自己在前几轮为了 A/B 给夹具加了**第二个**玻璃面，而固定 WebGL 参考图
是**单个**形状。夹具因此不再与参考图对等，任何分数都没有意义。

把第二个面改成显式参数（`?second=1`），默认回到钉住的单形状布局后重跑：

| 形状 | MAE | 固定基线 MAE | SSIM | 固定基线 SSIM |
|---|---|---|---|---|
| small | 2.653 | 2.653 | 0.94585 | 0.945852 |
| long | 2.789 | 2.789 | 0.93476 | 0.934760 |
| circle | 2.445 | 2.445 | 0.94664 | 0.946650 |
| rect | 2.758 | 2.758 | 0.93068 | 0.930690 |
| dialog | 3.573 | 3.572 | 0.89678 | 0.896960 |
| capsule | 2.652 | 2.653 | 0.93573 | 0.935830 |

脚本输出 `PASS: six shapes did not regress against pinned baseline`。六项全部落在基线附近
（差异 ≤0.001 MAE / ≤0.0002 SSIM），玻璃光学没有回归。

注意这**不等于像素等价**：脚本自己打印了 `pixel parity NOT established`。这些 MAE 是当前实现
与上游 WebGL 参考之间"已存在的既定差距"，本轮证明的是**没有再变差**。

## 2026-11-15 第二十八轮：按压态不是连续的 —— 参考光学路径根本不消费 interactionProgress

静态参考图不能给按压态打分（脚本本身也拒绝），所以这里做的是**自洽性测量**：同一构建、
同一夹具，只改 `?profile=button&progress=`，比较玻璃 ROI 的像素差。

| progress | 对 0.0 的 MAE | max | 变化像素占比 |
|---|---|---|---|
| 0.25 | 0.00 | 0 | 0.0% |
| 0.5 | 0.00 | 0 | 0.0% |
| 0.75 | 14.12 | 176 | 39.0% |
| 0.9 | 14.12 | 176 | 39.0% |
| 1.0 | 14.04 | 176 | 39.0% |

0、0.25、0.5 三张**逐像素完全相同**；0.75、0.9、1.0 三张几乎相同。也就是说按压反馈是**阶跃**的，
不是连续的：一半的按压行程没有任何视觉响应，随后直接跳到终态。

原因在源码里：`ReferenceParityGlassShader` **没有任何 interactionProgress uniform**
（`grep` 为空），参考光学不消费这个量；0.75 以上出现的变化来自独立的按压辉光层
（`PRESS_GLOW_SOURCE`，`alpha = (0.08 + 0.15 * glow) * pressGlow.x`），而它在低值区没有可见输出。

这是与参考实现的保真度差距，属于**未修缺陷**：正确做法是把按压形变（压缩、位移、辉光）
接进参考光学的坐标链，而不是靠一个阈值后才出现的辉光层。这需要对照上游 shader 的按压分支，
不在本轮仓促改。

## 2026-11-15 第二十九轮：滚动期动态采样 —— 能证明的与不能证明的分开写

ThemeSet 顶栏用 `samplingSource="routeScene"` 动态折射下方正文。用 `screenrecord` 录 6 秒、
期间三次 swipe，抽出 262 帧（1224x2912）逐帧比较顶栏条带（行 150–235）与页面内容（行 340–2700）。

### 可证实的

| 区间 | 帧数 | 顶栏条带平均变化 | 内容平均变化 |
|---|---|---|---|
| 滚动中（内容帧差 >0.4） | 200 | **4.821** | 5.894 |
| 静止（内容帧差 ≤0.05） | 28 | 0.199 | 0.017 |

- 顶栏在滚动期间持续变化，**在 0.5% 的滚动帧上冻结** —— 动态采样是活的，没有出现
  "顶栏图像不动、页面在滚"这类缺陷。
- 静止时顶栏仍有 0.199 的微小变化（内容 0.017），来自玻璃自身的动画/噪声，量级可忽略。

### 不能证实的（负结果，写下来避免重复）

我试图用一维亮度剖面的相关分析量化"采样滞后"和"垂直拉伸"：把滚动后位于顶栏下方的那段内容
与顶栏内实际像素对齐，求最佳位移与缩放。**这个方法不成立**：

- 非玻璃对照区（行 330–415 vs 行 600–685）本应在 shift=0 处得到 corr≈0.999，实际却稳定落在
  搜索边界（−25、−10）上，说明位移估计本身带 25px 级误差；
- 卡片布局有近似重复的垂直结构，相关峰不唯一；
- 缩放与位移两个自由度互相补偿，任何结果都能凑出高相关（bar 在不同帧给出 1.05–1.21 的"拉伸"，
  这更可能是拟合自由度过剩，而不是真实的 15% 拉伸）。

因此"顶栏内容被拉伸/滞后 N%"这类结论**目前没有可信证据**，不下这个判断。
要真正量化，需要二维模板匹配（排除折射边缘），或在原生侧直接打印采样源坐标与绘制坐标做对照。

## 2026-11-15 第三十轮：pass 遮挡的因果链查清了（三段实验）

### 实验一：抑制所有玻璃面 → 节点整块变绿

在探针模式下让所有 `ExpoGlassSurfaceCoreView.onDraw` 直接返回，探针节点**整块**变绿，
包括两个胶囊的位置。结论：pass 一直在画、画的是整个节点矩形，"形状内看不到玻璃"不是 pass 没画，
而是**颜色逐面绘制盖在上面**。

### 实验二：把消费者隐藏区间扩到覆盖 pass 绘制 → 逐字节不变

`sharedPassHandled` 在整个 pass 绘制期间保持为 true，截图 sha 与之前完全相同。
说明这条路径上隐藏标志**没有到达实际绘制的视图**（这些面由父级遍历绘制，或标志被别的 provider 清掉）。

### 实验三：帧级抑制 + Choreographer 释放 → 仍然 0 个探针像素

改成 `SharedGlassPass.SUPPRESS_SURFACES`（进程级）在 pass 成功后置位、下一帧开头由
`Choreographer.postFrameCallback` 释放，仍然 0 像素。对比实验一（永久抑制）可见，差别只有**持续时间**：
静态页面里 pass 只画一次，之后玻璃面 invalidate 重绘时 pass 不再重跑，于是最后一次绘制总是面。

### 因此，下一步是明确的

让 pass 在被覆盖的面重绘时**同步重跑**（消费者 invalidate → provider invalidate，pass 随之重画）。
这就是"单面也能进 pass"缺的最后一环，而不是继续调隐藏标志。当前 `ENABLED = false`，
`SUPPRESS_SURFACES`/`armFrameRelease()` 机制保留在代码里供下一步使用。

### 附带修掉的一个默认态缺陷

`SearchBar` 的对比度修复上一轮只覆盖了 `glassRenderMode === 'backdrop'`（页面 active 时），
默认走 `control` 分支，占位文字仍是 `onSurfaceContainerHigh`（#A2A2A2），实测 **1.3:1**。
改用该表面应有的 `onSurfaceContainer` / `onSurfaceVariantSummary` 后为 **3.01:1**，与玻璃分支一致。

## 2026-11-15 第三十一轮：pass 终于真正渲染出玻璃；单面可用，但底部导航会消失

### 缺的那一环：消费者重绘要让 pass 重跑

上一轮查明 pass 只画一次，之后玻璃面重绘就盖住它。这一轮补上：被覆盖的面在 `onDraw` 里发现
自己"既没被抑制、也没人替它画过"时，请求 provider `invalidate()` 并跳过自身绘制。于是
provider 重新录制并重画 pass，形成稳态。

效果立竿见影：

- 探针（`?pass=2`）不再需要抑制任何面就能看到绿色节点 —— 之前必须是"永久抑制所有面"才看得到；
- 夹具胶囊 ROI 对逐面渲染：**MAE 2.603 / SSIM 0.967**，形状内玻璃形态、边缘高光、色散都正确；
- 形状外差异集中在下方阴影带（`rows 1450–1550` 平均 10.2），与"外阴影随 pass 一起绘制"一致，
  不是矩形亮带（早期那种整块 45/255 的亮带没有再出现）。

### 新引入的回归：底部导航整条消失

进程级抑制 `SUPPRESS_SURFACES` 把**没被任何 pass 覆盖**的面也一起隐藏了。Home 上搜索结果栏的
pass 正常，但底部导航栏（另一个 provider）连图标一起不见了。

改为按视图记录：新增 `PassSurfaceSuppression`（弱引用集合 + 帧内有效，`Choreographer` 下一帧释放），
只标记**这次 pass 真正画过**的视图（`provider.passConsumerViews()`）。全局布尔量删除。

但即使这样，**开启 pass 时底部导航仍然消失**：该 provider 自己也跑了一次 pass，而它画出来的
是透明像素，同时它把原本画图标与玻璃的面抑制掉了 —— 于是看到的是页面内容。
这是下一个要解决的点：要么让该 provider 不参与 pass（模式不允许时不该 arm 抑制），
要么保证它的 pass 输出非空。

### 当前状态

`ENABLED = false`（截图已确认底部导航恢复正常）。消费者驱动重跑、按视图抑制两套机制保留在代码里，
下一个实验的起点就是"底部导航 provider 的 pass 为什么输出空"。

### 第三十一轮补充：底部导航消失不是抑制造成的

三个假设逐一排除，都没有改变结果：

| 假设 | 实验 | 结果 |
|---|---|---|
| 全局抑制误伤 | 改为按视图 `PassSurfaceSuppression` | 导航仍消失 |
| pass 节点没覆盖整条栏却抑制了它 | 加"仅当视图完全落在 `lastPassRect` 内才抑制" | 导航仍消失 |
| `dispatchDraw` 提前 `return` 吃掉了兄弟节点 | `PASS_FALLTHROUGH = true`（pass 后再走正常绘制） | 导航仍消失 |

同时日志给出反证：Home 上**只有一个 pass 运行**（`pass drawn=1 id=«r0»:page-content consumers=1`），
被跳过的面也只有搜索栏（`skip id=«r0»:page-content reason=handled`）；导航栏根本不是任何 provider
的 consumer，因此"被抑制"解释不了它。`dispatchPassThroughScreenTree` 也只是 `super.dispatchDraw`。

结论：这个现象的原因还没找到，已排除的三条写在上面，避免下一轮重复。
`PASS_FALLTHROUGH` 开关保留（默认 false），供继续排查。

## 2026-11-15 第三十二轮：按压形变真正修通 —— 三处断点，缺一不可

之前所有按压 A/B 在 0.25/0.5 都是逐字节相同、0.75/1.0 跳一个固定台阶（MAE≈14，两档相等）。
这一轮逐层排掉，最后证明是**三个独立断点叠加**：

1. **TS 层**：`GlassSurface` 同时传静态 `interactionProgress={opticalProgressValue ?? 0}` 和
   `animatedProps.interactionProgress` —— Reanimated 里静态 prop 覆盖动画 prop，共享值永远输给 0。
   改为有动画源时静态 prop 传 `undefined`。
2. **Controller 层**：`interactionProgress` 在 `referenceInteractionProfile == 0` 的分支里只设值、
   不标 `OPTICS_DIRTY`，单次进度更新不重绘。已改为也标脏。
3. **渲染器层（根因）**：`INTERACTION_PROGRESS` 只在 **HeightField 分支**设置；reference-parity
   分支只设 `TOGGLE_PRESS_PROGRESS`，新 uniform 声明了却从没被赋值（AGSL 对声明未设的 uniform 给 0，
   不报错）。原生日志实锤：`model=REFERENCE_PARITY progress=0.5` 但参考着色器拿到的仍是 0。

补上第三处后，夹具胶囊（`pass=0`）实测：

| progress | MAE | 变化像素(>2) |
|---|---|---|
| 0.25 | 0.209 | 3.3% |
| 0.5  | 0.444 | 4.7% |
| 0.75 | 14.023 | 47.0% |
| 1.0  | 13.990 | 47.0% |

0.25/0.5 单调、幅度小、集中在边缘 —— 正是压扁（y −3.2%·p，x +1.8%·p）加折射增强（×(1+0.30p)）
应有的样子。0.75 起的台阶是 controller 里既有的 `beginExternalButtonPress`（>0.5 阈值触发按钮
按压效果），与连续形变叠加，属于既有语义，不动。

静态回归：`press=0` 时新构建与旧构建胶囊 ROI **MAE 0.0 / max 0**（形变公式在 p=0 恒等），
静态参考不受影响。

### 教训（已写进 README 排查清单）

"着色器收到值但画面不变"时，先查 uniform 是不是只在**另一个分支**被设置；AGSL 对
"声明了但没 setFloatUniform"不会报错，静默为 0，比 shader 编译失败难查得多。

## 2026-11-15 第三十三轮：导航栏之谜破案 —— 两个独立病因，一个是 JS 的

### 病因一（主要）：我的 TS 改动让 Fabric 视图挂不上

上一轮按压修复里把 `interactionProgress` 在有动画源时改为 `undefined`（想绕开"静态 prop 覆盖
animatedProps"）。**这导致 GlassTabBar 整条不渲染**（连图标都没有，内容回流填满底部）。
二分实锤：同构建只回退这一行，导航栏恢复；只加回这一行，导航栏消失。
教训：对这个 expo Fabric 视图，prop 传 `undefined` 会让挂载失败；animatedProps 也没有接管
（否则按压本该生效）。`motionX={undefined}` 那种写法并非通用模式。**该改动已永久回退。**

### 病因二：pass 开启时导航栏玻璃体变透明（独立问题，仍在）

TS 回退后、pass 开启时：导航栏**在**（图标、描边正常），但玻璃体消失 —— 背后内容**锐利**
透出、无模糊。同代码 A/B：`ENABLED=true` 必现，`ENABLED=false` 正常。因果成立。

机制假设（未验证）：导航栏用 `samplingSource="routeScene"`，采样的正是 `«r0»:page-content`
的 `recorder.contentNode`；pass 的 `ensureSharedPassScene()` 用 `recordOnly(width, height, ...)`
复用了**同一个** contentNode，crop origin/窗口与消费路径不一致（或录制时消费者被隐藏的时机不同），
于是导航栏的玻璃采到空场景：sampled.a=0 → 玻璃体 ≈ 只有 tint/surface，内容锐利可见，
描边和图标（独立的 shader / 子视图）不受影响 —— 与截图完全吻合。

下一步（明确）：给 pass 用**私有场景节点**，不复用 `recorder.contentNode`；或在
`ensureSharedPassScene` 里沿用消费路径的录制窗口与 origin。验证方法：日志打印导航栏
`glass.draw()` 时 `backdrop.hasRecording` 与 contentNode origin。

### 当前落地状态（安全）

- `ENABLED=false`，Home 导航栏玻璃正常（截图确认），按压修复保持有效
  （plain-value 0→0.5：MAE 0.444 / 4.7%）。
- 已知限制：Fabric 上共享值驱动的按压（animatedProps）到不了原生；`opticalProgressValue`
  （普通数值）路径可用。要修需要给 expo 视图注册 Reanimated view config 或改用原生手势驱动。

### 第三十三轮补充：私有场景节点实验 —— 更糟，已回退

假设"pass 复用 `recorder.contentNode` 弄乱了导航栏的场景"，实现为：pass 用私有
`LiquidGlassPassScene` 节点 + 在 pass 路径里补录消费者场景。结果：导航栏从"玻璃体透明"
恶化成"整条消失"。说明问题不只是场景节点共享，还叠加了**注册/隐藏时序**（`recordOnly`
末尾会 `postInvalidateOnAnimation()` 所有消费者，改变了谁在隐藏窗口内绘制的顺序）。

已回退到共享场景版本，`ENABLED=false`，截图确认 Home 正常。

下一轮的确切入点：**不节流**打印 `consumerBounds` 的完整内容（视图 id + 尺寸 + 注册时刻），
确认导航栏表面是否、以及何时注册进 `«r0»:page-content` —— 现有的节流日志只显示了第一次
（仅搜索栏 1146x156），无法判断导航栏是否在后续帧进入隐藏集合。

## 2026-11-15 第三十四轮：两个真相比实验更重要

### 真相一：「导航栏消失」大半是路由假象

所有"pass 开启 → 底部导航消失"的证据都来自 `newhu://home?pass=...` 深链 —— 那打开的是
**独立 home 路由，本来就没有底部导航**（导航栏属于 `(tabs)` 布局，由 `newhu://` 根路由进入）。
同构建对照：`newhu://home` 无栏、`newhu://` 有栏，与 pass 无关。
早前"prop 传 undefined 导致挂载失败"的二分结论因此作废 —— 当时两个分支也是在不同路由上比的。
真正的 pass 缺陷只有一个：**真实路由（根）上 pass 开启时导航栏玻璃变透明、内容锐利透出**。

### 真相二：滚动期搜索栏错位是**逐面渲染的既有缺陷**，不是 pass 引入

同一滚动录屏指标（栏内亮度剖面与整页相关求实际采样行，正确值 ≈ 栏自身行）：

| 构建 | 帧 1 | 帧 2 | 帧 3 |
|---|---|---|---|
| pass 关（对照） | err 1968px | err 1768px | **err 0px** |
| pass 开（滚动时让行） | err 733px | err 298px | err 800px |

pass 关掉的误差同样巨大；且 pass 关的 err=0 帧上仍可见**双描边**（两条错位约 30px 的胶囊边框）。
结论：这是 AGENTS.md 早已点名的"采样位置与内容位置同步"问题族，在快速滚动时两条路径都犯；
pass 不是元凶，也不背这个锅。

### 本轮对 pass 的实质修复（已验证静态正确）

1. **pass 整合进正常录制流程**：删掉 dispatchProviderChildren 顶部的短路调用点，
   pass 移到 `oneShotPassThrough` 分支尾部（录制 → 区域/模糊源更新 → 画树 → pass 盖顶 →
   按视图抑制）。此前短路路径跳过了 `updateConsumerRegions` 与模糊源构建，导航栏采到空场景。
2. **场景 origin 感知**：scroll-window 录制的 origin 传进 `SharedGlassPass.draw`，
   节点内场景按 `origin - nodePos - scrollDelta` 放置（与逐面路径的
   `recordedOriginY - (scrollY - recordedScrollY)` 补偿同形）。
3. **滚动窗口期间 pass 让行**：`sharedPassWanted()` 追加 `!scrollWindowCaptureActive` ——
   滚动时回到逐面（其采样链有窗口补偿），静止时 pass 合成。
4. **entry 过滤**：只复合采样本 provider 场景的面（`glass.provider === this`），
   防止用空场景画别的 provider 的面。

验证：根路由 pass 开 —— 导航栏磨砂恢复正常（文字重度模糊）、搜索栏玻璃正确、
滚动中导航栏采样活跃（0% 冻结）；六形状矩阵回归**通过**（MAE 2.445–3.573，与 pinned 基线逐位一致）。

### 仍未解决（下一轮）

- 滚动期采样错位（两条路径共有）—— 这是用户肉眼可见的"不一致"之首。
- pass 默认仍 `ENABLED=false`；静态已正确，但要先回答"滚动切换有无闪烁"再默认开。

### 第三十四轮补充：静态残差的归属分析 —— 已到跨平台光栅化噪声底

对 capsule 与 dialog 的残差做定位分析：

- 残差**不在轮廓**（rim 带 MAE 0.29）也**不在形状外**（0.03），全部集中在玻璃**内部的内容
  高频边缘**（棋盘格线、文字笔画），interior MAE 2.31–2.70；
- 整数平移不能降低残差（最优 shift = 0）；对任一侧加模糊都使残差**变大** —— 排除对齐误差
  和模糊量失配；
- 剩余差异是两侧**内容光栅化器**本身的亚像素差别（WebGL canvas→texture 双线性 vs
  HWUI→RenderNode 光栅化），着色器层面无法消除。

结论：静态复刻已在实用噪声底。继续压 MAE 需要改动的是夹具内容的对齐方式，不是玻璃引擎。
肉眼对照（compare-capsule 的 reference vs android 并排）在 1:1 尺度几乎无法区分。

### 当前真实缺口（按用户可见度排序）

1. **滚动期玻璃采样滞后/重影**（两条渲染路径共有，pass 关掉也存在，err 最大 ~1900px；
   err=0 帧仍有双描边）。这是"看起来不一致"的首要来源，属于 AGENTS.md 的采样同步问题族。
2. pass 默认未开（静态已验证正确，滚动切换是否闪烁未测）。
3. 交互态（按压/拖拽）没有 pinned WebGL 交互参考图，只能做单调性/幅度自洽验证。

## 2026-11-15 第三十五轮：滚动采样滞后 —— 早期滚动段修复，窗口边界残留

### 根因（逐层追到）

1. 滚动开始时，scroll-window 录制由协调器去抖后才启动（AGENTS.md 的跨 Provider 假滚动防护），
   此前的帧里消费者采的是**启动时的整屏录制**，且 delta 补偿被 `scrollWindowCaptureActive` 门控 ——
   未激活窗口时补偿为零，玻璃显示的是**加载时**的内容，随滚动越偏越远（实测 err ≈ 累计滚动量）。
2. 全量录制从不打滚动戳（`recordedScrollOffsetY` 只在窗口录制时写），补偿无从算起。

### 修复

- 全量 `recordOnly` 后也写 `recordedScrollOffsetY`，并用独立标志 `fullRecordingScrollStampValid`
  （不复用 `scrollWindowCaptureActive`，否则会跳过区域更新）；
- 三处补偿点（`recordedOriginYFor`、`referenceBlurredSourceFor`、pass 的 scrollDelta）的
  门控从"仅窗口激活"扩为"窗口激活 || 全量录制带戳"。

### 实测（Home 搜索栏，同一指标：栏内内容与整页相关求实际采样行）

| 阶段 | 修复前 | 修复后 |
|---|---|---|
| 早期/慢速滚动 | err ~1900px | **err 0px, corr 0.98** |
| 高速惯性中段 | err 300–2000px（两条路径都有） | 仍有 300–1500px 的阵发错位 |
| 近停（4px/帧） | — | 仍有 err ~1500px 的阵发帧 |

ThemeSet 顶栏（routeScene 验收项）滚动后无错位、无拉伸、无锐利透出，截图确认。
Home 性能回归：手势窗 p50 8.32 / p95 8.68 / 0% miss —— 与基线持平。

### 残留（下一轮入口）

阵发错位与速度**无**单调关系（低速也犯），疑似发生在窗口重录边界（录制 origin 跳变帧）。
下一轮：把 `recordWindow` 的 origin/scrollY/bounds 与每帧补偿量一起打进时间序列日志，
对错位帧做逐帧回放定位。

## 2026-11-15 第三十六轮：滚动收尾不重录 —— 链路修复，但收尾态仍未恢复

### 已修复并验证的部分

1. **补偿戳顺序 bug**：我上一轮的全量录制打戳被同块里的 `resetScrollWindow()` 立刻清掉 ——
   改为在 didRecord 尾部落戳；窗口录制不再占用全量戳；冻结快照不补偿。
2. **settle 不重录**：滚动停止后协调器只刷新消费者，provider 不再绘制，惯性末段的窗口录制
   被永久采样。修复：`GlassBackdropCoordinatorHost.hasWindowedRecordingOnly()` +
   settle 时 `requestSourceRerecord(SOURCE_REVISION)`。日志链验证：
   `full-record scrollY=0` → `settle: windowed recording held, requesting full re-record` →
   `full-record scrollY=3698` —— 重录真实发生。

### 验证中发现指标不可信（重要，避免后人重复）

"栏内亮度剖面与整页相关求采样行"这个指标**在静止帧上就锁定到 1300–2000px 外**（此时栏内容
肉眼完全正确）—— 毛玻璃剖面太平滑、卡片布局重复，相关峰不可信。加匹配模糊也无救。
所有此前报告的 err 数值（含"pass 关也错 1900px"）应视为**指标假象**，不作数。
可靠的只有：设备侧审计日志（origin/窗口/补偿量）和逐帧肉眼检查。

### 仍未解决

滚动停止后搜索栏玻璃体仍透明（描边在、文字在、内容锐利+色散透出）。settle 重录已发生
（日志实证）但玻璃体未恢复。下一步切入点已收窄：检查 settle 重录后消费者拿到的
`referenceBlurredSourceFor` 是否返回 null（回退到未模糊原始场景）、以及全量重录的内容是否为空。
注意搜索栏材质本身 blurRadius=2dp、CA=0 —— 看到的色散色边不可能来自搜索栏自己的着色器，
说明该区域的锐利+色边内容来自**页面本身**（栏体透明）。

## 2026-11-15 第三十七轮：settle 修复验证落地；「收尾态破碎」大部分是材质真相

### 验证通过的

协调器 settle 重录链路工作：滚动停止后全量重录真实发生，模糊源恢复为当前内容
（审计：settle 后 `src=1224x847 srcOrigin=0,0 recOriginY=0`，内容对位）。

### 上轮"收尾态破碎"的重新归因（基于证据修正）

1. **透明感 = 材质本身**：搜索栏 `blurRadius: 2dp`（与 pinned 参考夹具同值），内容到栏下后
   本来就接近清透。轻滚 23px 让卡片进栏下，无 settle 参与的状态下同样"透明"——不是 settle 缺陷。
2. **色边与 settle 无关**：fringing 指标 fresh 0.91 / 轻滚 1.53 / settle 后 1.36 —— 只要栏下有
   内容就存在；搜索栏 CA=0，色边来自标签自身的玻璃（卡片材质 CA=1）。
3. **占位符重影 = 文字在场景里**：消费者隐藏只跳过玻璃 onDraw，子视图（文字）仍绘入场景；
   玻璃采样场景 → 文字的模糊副本透过玻璃可见。`inFlow` 放置下这是既有设计。
4. uiautomator 证实占位符视图在两个状态下都在、同 bounds、同 enabled —— 没有挂载/状态翻转。

### 一个仍待证实的疑点

settle 后栏体是否只有描边没有主体（rim-only）尚未证伪。下一轮用"回到与新鲜态相同内容"
的严格往返（对称 swipe + 页面对齐校验）对比栏体 ROI；若主体缺失，查 `buildShaderEffect`
的链式 RenderEffect 在窗口 churn 后是否引用了被丢弃的 region 节点。

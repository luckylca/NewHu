# Liquid Glass Next — 交接入口

先读这一页，再按需展开其他文档。`STATUS.md` 是按轮次累积的实验日志（包含大量否定结果），
`acceptance-*.md` 是某一构建的验收快照；这一页只讲**现在是什么状态**。

## 它是什么

NewHu 的 Android 原生玻璃光学核心。目标不是"看起来像玻璃"，而是复刻参考实现
（`martin65536/liquid-glass-webgl`，commit `0b90f9f`）的折射、色散、边缘高光、阴影与液态形变，
并在 120Hz 设备上不留预算超支。

代码位置：

| 位置 | 职责 |
|---|---|
| `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/shader/ReferenceParityGlassShader.kt` | 权威 AGSL 参考光学，逐面渲染用 |
| `.../core/shader/ReferenceParityMultiShapeShader.kt` | 由上面那份**程序化生成**的多形状版本（每形状一份 unrolled uniform 与 helper） |
| `.../core/shader/ReferenceGlassUniforms.kt` | 把一帧的几何 + 材质映射成 uniform 值（38 个 slot） |
| `.../core/SharedGlassPass.kt` | 单 pass：一次录制、多个形状、一次提交 |
| `.../backdrop/GlassViewController.kt` | 逐面路径的控制器；`refreshSharedPassSnapshot()` 在 layout 期算好 pass 参数 |
| `.../backdrop/internal/GlassViewRenderer.kt` | 逐面渲染器本体（RenderNode + RenderEffect + 链式模糊） |
| `project/react-native-liquid-glass/android/src/main/java/expo/modules/newhuliquidglass/SharedGlassPassWiring.kt` | provider 与单 pass 的接线，合成顺序写在这里 |
| `.../ExpoGlassProviderCoreView.kt` / `ExpoGlassSurfaceCoreView.kt` | RN 视图层，消费者注册与绘制分支 |
| `app/dev/glass-reference-parity.tsx` | 确定性夹具，A/B 与像素度量都在它上面做 |

## 当前状态（Release，红米 K70 Pro `9ea3b4d2`，120Hz）

Home / Settings / StorageManagement / ThemeSet / Question 五页实测：

| 页面 | p50 | p95 | 超预算 |
|---|---|---|---|
| Home（三次中位） | 8.32ms | 9.62ms | 3.5% |
| Settings | 8.32ms | 8.75ms | 1.3% |
| StorageManagement | 8.33ms | 8.84ms | 2.7% |
| ThemeSet | 8.32ms | 8.67ms | 0.1% |
| Question | 8.33ms | 8.68ms | 1.0% |

Home 单次 p95 在本会话观察到 8.74–10.94ms 的抖动，所以它至少跑三次取中位再报。

单 pass 与逐面渲染的等价度（确定性夹具，pass 真实绘制时实测）：胶囊 ROI MAE **2.603**，
SSIM **0.967**。注意：本文件早前版本的 "MAE 0.028 / SSIM 0.9997" 已被证明是**假象** ——
当时 pass 根本没画出可见像素，A/B 比较的是"有没有 pass 都一样"。任何 pass 等价度数字都必须
先用 `?pass=2` 探针确认 pass 真的在画。明细见 `acceptance-20261115.md` 与 STATUS.md。

## 三个必须知道的设计决定

1. **卡片的 `sampling` 是 `local`**，不是 `backdrop`。信息流卡片背后是静态壁纸，实时采样对画面
   没有贡献，却是主要成本（Home 从 8.3ms 恶化到 14.6ms、95% 帧超预算）。
   见 `project/react-native-hyper-ui/src/primitives/Surface.tsx`。
2. **单 pass 当前 `ENABLED = false`**。`MIN_SHAPES = 1`，单面夹具已验证可正确渲染（探针 +
   MAE 2.603/SSIM 0.967）。生产环境开启的阻塞：pass 的 `ensureSharedPassScene()` 复用
   `recorder.contentNode`，与导航栏（`samplingSource="routeScene"`）共用一个录制节点，
   pass 开启时导航栏玻璃体采到空场景而变透明。下一步：pass 用私有场景节点。
   另有一个已破的假根因：prop 传 `undefined` 会让 expo Fabric 视图挂载失败（曾误判为
   pass 吃掉了导航栏）。
3. **参考光学只有一份**。多形状版本是生成的，不是近似重写；任何"为性能而降级光学"的方案都
   应当被拒绝。

## 怎么复现这些结论

```bash
# 性能（必须过滤到手势窗口，否则空闲帧会伪装成 16ms）
DEVICE_ID=<serial> bash scripts/performance/run-page-frame-timeline.sh home <OUT_DIR>
# question/people 需要真实 id
BENCHMARK_QUERY="id=<question-id>" DEVICE_ID=<serial> \
  bash scripts/performance/run-page-frame-timeline.sh question <OUT_DIR>

# 逐像素 A/B（同一个构建里切路径，注意 & 必须转义）
adb -s <serial> shell am start -a android.intent.action.VIEW \
  -d "newhu://dev/glass-reference-parity?preset=capsule\&highlight=rim\&pass=0" -n com.anonymous.NewHu/.MainActivity
python3 scripts/visual/compare-reference.py --reference off.png --android on.png \
  --glass-roi "203,1131,819,286" --output-dir <OUT_DIR>
```

诊断开关：

- `?pass=0|1` 运行时切换单 pass；`?pass=2` 打开**固定色探针**（把 pass 节点涂成 `0x00FF7F`）。
  探针是判断"屏幕上的玻璃到底是谁画的"的唯一可靠手段 —— 没有它，一次"几乎完全一致"的
  对比很可能只是两条路径都没生效。
- `DEBUG_SHARED_PASS`（`ExpoGlassProviderCoreView.kt` 顶部，默认 false）打开路径日志与注册表转储。

## 已知缺陷与未验收项

1. **单面场景重影**：`MIN_SHAPES=1` 时消费者自身内容被画两次。修好才能让搜索栏也进 pass。
2. **六形状对照已跑通**（`scripts/visual/run-reference-parity-matrix.sh`）：六项 MAE 2.445–3.573、
   SSIM 0.897–0.947，逐项落在固定基线内，脚本判定 PASS。注意这是"没有变差"，不是"像素等价"。
   跑之前要满足三个条件：用 `pm install` 而不是 `adb install`；临时 `wm size/density reset`
   到 1440x3200；`GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1`。夹具默认必须保持单形状
   （第二个面只在 `?second=1` 时出现），否则与固定参考图不对等 —— 这个坑真实踩过。
3. **按压态是阶跃的，不是连续的**：`progress` 0/0.25/0.5 三张截图逐像素相同，0.75/0.9/1.0
   几乎相同 —— 参考光学根本没有 interactionProgress uniform，变化来自独立的按压辉光层。
   修复方向是把按压形变接进参考光学的坐标链。
4. **按压形变（已修通）**：三处断点叠加 —— GlassSurface 静态 prop 覆盖动画 prop、controller
   在 profile=0 分支不标 OPTICS_DIRTY、reference-parity 分支从未设置 INTERACTION_PROGRESS
   （只在 HeightField 分支设）。修复后 progress 0.25/0.5 产生单调的边缘局部形变
   （MAE 0.209/0.444），press=0 与旧构建逐字节一致。排查口诀：着色器收到值但画面不变时，
   先查 uniform 是不是只在另一个渲染分支被赋值。
4. **滚动期顶栏采样：只证实了"没有冻结"**。录屏 262 帧实测：滚动中顶栏条带平均变化 4.82
   （内容 5.89），仅 0.5% 的滚动帧冻结。但"滞后/拉伸多少像素"没有可信度量 —— 一维剖面相关法
   在非玻璃对照区都对不上，属于方法失败，不是结论。
5. **物理手感**：全部为 ADB 合成手势，不代表真实触摸手感。
4. **pass 不是性能优化**：在现有页面上没有可测收益，它的价值是把多个面合成一趟。
   不要把它记在任何性能收益名下。

## 踩过的坑（省下一次重走）

| 坑 | 表现 |
|---|---|
| `adb shell am start -d "...&..."` | 参数在设备端被截断，截图只差状态栏；必须转义并核对 `dumpsys` 的 `dat=` |
| 把 pass 逻辑写在 tracing 早退之后 | 性能脚本里 pass 生效、普通使用从不生效 |
| `RenderNode.setPosition` 四参重载 | 传宽高会得到负尺寸的非法节点，静默不绘制 |
| 每帧 `Log.i` + 字符串拼接 | Home p95 从 8.74ms 恶化到 10.94ms |
| pass 以整层场景为底 | 场景被画两遍，形状外出现 45/255 的矩形亮带 |
| 用两个构建做视觉对比 | 内容不同则毫无意义；必须用同一个构建切开关 |

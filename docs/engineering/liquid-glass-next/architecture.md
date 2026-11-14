# Liquid Glass Next — 架构

本文件定义新引擎的分层与四个核心概念的边界。它只描述**已决定**的结构；未验证的推测一律标注。

## 1. 分层

```
NewHu 业务页面 / app 路由
        ↓  只使用组件接口，不接触 Shader / RenderNode / GPU
React Native Hyper UI（Surface / Card / Button / TopAppBar / TabBar …）
        ↓  只使用材质角色与采样意图
Liquid Glass Native Core（android-core）
        ↓
Android HWUI（RenderNode + RenderEffect + AGSL RuntimeShader）
```

Native Core 不允许出现 NewHu、知乎、首页、评论区、主题角色等业务概念。`variant` 名称可以存在，但必须映射到通用光学参数。

## 2. 四个核心概念互相独立

| 概念 | 负责 | 不负责 |
|---|---|---|
| **GlassShape** | 圆形、胶囊、G2 圆角矩形、SDF 纹理形状；只描述轮廓 | 材质、采样、交互 |
| **GlassMaterial** | 折射深度与偏移、模糊、色散、饱和度/亮度/对比度、tint 与 surface color、高光、内外阴影 | **是否使用真实背景** |
| **GlassBackdrop** | 明确的 Scene Source、动态/静态/冻结状态、采样范围、坐标与版本 | 光学参数 |
| **GlassInteraction** | 按压进度、局部触摸坐标、速度、位移、形变、回弹 | 光学外观 |

硬性约束：**材质不得隐式决定采样**。

这条约束在旧引擎里被违反：`GlassSurface.tsx:683` 用 `opticsModel === 'referenceParity'` 直接决定 `sampling='backdrop'`，把 Hyper UI 显式声明的 `sampling="local"` 覆盖掉，使 Local 路径不可达。2026-11-15 已解耦：显式 `sampling` 永远优先，`opticsModel` 只提供缺省值。

## 3. Scene Source

每个玻璃层必须显式声明它采样哪个场景，而不是从组件类型推断。

```
SceneSource {
  id           稳定标识
  kind         route | theme | local-composite | frozen
  scope        该源覆盖的坐标范围与裁剪区
  revision     内容版本（用于判断是否需要重新录制）
  frozenAt     冻结时刻（仅 frozen）
}
```

采样顺序（层号即 zOrder）：

```
Layer 0  页面内容（滚动列表、文本、图片、WebView）
   ↓
Layer 1  导航栏玻璃容器
   ↓
Layer 2  导航图标与文字
   ↓
Layer 3  选中指示器透镜  ← 采样 Layer 0..2 的局部合成结果
```

禁止事项：

- 上层透镜不得用页面壁纸冒充下层局部内容。
- 同一棵渲染树内的 RenderNode 不得采样自身（`resolvedInlineBackdrop` 的判断就是为了避开这条）。
- 用 tint / blur / 不透明色块去掩盖错误的采样来源。

依赖关系必须是 DAG，且要在注册时检测环。

## 4. 坐标系统

必须在类型上区分下列坐标系，禁止裸 `Float` 互传：

| 坐标 | 定义 |
|---|---|
| RN dp | 组件测量值（`measureInWindow` 返回的点） |
| Android px | 物理/逻辑像素，受 `density` 与 override 分辨率影响 |
| Window | 全窗口；跨 native-stack 分支仍然有效，故 `measureLayout` 不可用 |
| Provider 局部 | `window - hostOrigin` |
| 录制坐标 | RenderNode 的 `originX/originY`，录制窗口的原点 |
| 裁剪坐标 | 局部裁剪矩形 |
| 滚动偏移 | 录制时的 `scrollOffsetY` 与当前值之差 |
| Shader 局部 | `fragCoord - ORIGIN - halfSize` |

当前实现里滚动只在一个位置进入：`ExpoGlassProviderCoreView.kt:233`
`originY - (currentVerticalScrollOffsetY() - recordedScrollOffsetY)`。

**风险（已确认代码事实，影响未测）**：`currentVerticalScrollOffsetY()` 是 DFS 取第一个 `ScrollView`（`ExpoGlassProviderCoreView.kt:669-677`），未必是真正滚动的那个；协调器的 target 集合却跟踪多个（`GlassBackdropCoordinator.kt:503-531`）。这条会在嵌套滚动页面上产生采样漂移。

## 5. 资源生命周期

| 资源 | 复用条件 | 释放时机 |
|---|---|---|
| Scene Source 录制 | 内容 revision 未变且几何未变 | 页面离开 / Provider 卸载 |
| Backdrop Recording | 静态背景可长期复用 | 同上 |
| Blur RenderNode | 半径 + 源身份 + 尺寸一致 | 源失效 |
| Shape Geometry | 形状参数一致 | 形状改变 |
| RuntimeShader | 参数签名一致 | 引擎级别常驻 |
| RenderEffect | 半径一致 | 半径改变 |
| RenderNode（Consumer） | — | Consumer 卸载 / 离屏 |

已知缺陷：模糊缓存只按半径分桶，且只有 `{2, 8, 16}dp` 附近能命中（`BackdropRecorder.kt:238-262`）；其他半径每个 Consumer 独立做一次完整模糊。缓存里只有 DisplayList + RenderEffect，**没有 GPU 纹理缓存**，因此“共享 RenderNode”不等于“共享一次 GPU 模糊”。

## 6. GPU 后端顺序

不改押注，按以下顺序验证：

1. **HWUI**：`RenderNode` + `RenderEffect` + AGSL `RuntimeShader`，保留 Android View 体系。当前路径，先穷尽。
2. **HardwareRenderer / HardwareBuffer**：显式共享背景预处理产物，验证同步、生命周期、颜色空间。
3. **Skia GPU / GLES / 独立合成器**：仅在前两者存在硬限制时。

不进入 Vulkan，不重写 RN 渲染体系。

任何方案都必须回答同一个问题：**如何拿到真实的 RN 页面内容**（滚动列表、文本、图片、WebView）。CPU Bitmap 截图 + 上传不能作为正式动态背景方案。

## 7. 已知会使材质“调了没用”的死参数

在 `REFERENCE_PARITY` 光学模型下，渲染器仍在 `GlassViewRenderer.kt:370/388/389` 上传这些 uniform，但 `ReferenceParityGlassShader.kt` 从不读取（grep 计数为 0）：

`BODY_REFRACTION_AMOUNT`、`SPECULAR_STRENGTH`、`FRESNEL_STRENGTH`、`motion`、`noiseAlpha`、`interactionVelocity*`

后果：JS 侧 `refractionBodyAmount`、`specularStrength`、`fresnelStrength` 的调参在 parity 模型下**完全没有光学效果**，历史调参结论存疑。统一材质契约时必须要么实现它们，要么从契约里删掉，不能继续传递。

细节见 [`reference-optics.md`](./reference-optics.md) §1.9 与 §11。

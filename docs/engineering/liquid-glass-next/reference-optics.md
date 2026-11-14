# Reference optics — the `REFERENCE_PARITY` optical specification

Evidence base: working tree at HEAD `4a567464feb5b17628399af754029b2cf8905541`, **dirty** —
`ReferenceParityGlassShader.kt`, `GlassViewRenderer.kt`, `GlassViewController.kt`, `BackdropRecorder.kt`
and `ExpoGlassSurfaceCoreView.kt` are modified in the working tree. Every line number below is a
**working-tree** line number, not HEAD's. No source file was modified and no build or adb command was
run for this document.

This document describes the optics as implemented. Where
[`docs/engineering/liquid-glass-reference-parity.md`](../liquid-glass-reference-parity.md) and the code
disagree, the code is authoritative and the disagreement is called out in §11.2 with a citation to both.

## 0. Citation legend

| short | absolute path |
|---|---|
| `RPShader.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/shader/ReferenceParityGlassShader.kt` |
| `BlurShader.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/shader/ReferenceBackdropBlurShader.kt` |
| `G2.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/geometry/G2RoundedRectangle.kt` |
| `Renderer.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/backdrop/internal/GlassViewRenderer.kt` |
| `Controller.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/backdrop/GlassViewController.kt` |
| `Recorder.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/backdrop/BackdropRecorder.kt` |
| `ExpSurface.kt` | `project/react-native-liquid-glass/android/src/main/java/expo/modules/newhuliquidglass/ExpoGlassSurfaceCoreView.kt` |
| `Uniforms.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/GlassUniforms.kt` |
| `Material.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/GlassMaterial.kt` |
| `Math.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/GlassMath.kt` |
| `Packer.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/GlassShapePacker.kt` |
| `SdfShader.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/shader/SdfScaleLensShader.kt` |
| `LFShaders.kt` | `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/core/LiquidGlassShaders.kt` |
| `liquidGlass.ts` | `project/react-native-hyper-ui/src/theme/liquidGlass.ts` |

Everything is AGSL + Android `RenderNode`/`RenderEffect`. There is no fragment program other than the
seven in `RPShader.kt` and the one in `BlurShader.kt`.

---

## 1. Uniform / parameter table

All units are **physical pixels (px)** unless the row says *dp* or *unitless*. dp→px conversion happens
exclusively on the Kotlin side (§2.4); the shader has no density value and cannot convert anything.

### 1.1 Stage A — backdrop blur pre-pass (`BlurShader.kt:15-17`)

| symbol | type | unit | meaning | Kotlin value | default |
|---|---|---|---|---|---|
| `content` | `shader` | — | provider backdrop node; the child sampler of the `RenderEffect` | `RenderEffect.createRuntimeShaderEffect(shader, CONTENT)` — `Renderer.kt:535` | always bound |
| `blurRadiusPx` | `float` | px | taps are multiplied by this; equals the Gaussian σ in px | `frame.blurRadiusPx` = `blurRadiusDp * density` — `Renderer.kt:532`, `Controller.kt:630` | `blurRadiusDp = 20f` (`Controller.kt:140`); RN setter fallback `20f` (`ExpSurface.kt:96`) |
| `sourceSizePx` | `float2` | px | clamp bounds; `ceil(w + insets.left + insets.right) × ceil(h + insets.top + insets.bottom)` | `Renderer.kt:530-533` | computed |

### 1.2 Stage B — body optical pass (`RPShader.kt:48-77`, uploaded at `Renderer.kt:429-496`)

| symbol | type | unit | meaning | Kotlin value (`Renderer.kt`) | default |
|---|---|---|---|---|---|
| `content` | `shader` | — | the blurred (or shared-blurred) backdrop layer | `:498` | always bound |
| `glassOrigin` | `float2` | px, layer space | top-left of the glass rect inside the padded layer | `(insets.left, insets.top)` `:430` | always set |
| `glassSize` | `float2` | px | glass rect size, **not** the layer size | `(frame.widthPx, frame.heightPx)` `:431` | `frame.widthPx = host.width` (`Controller.kt:610,623`) |
| `glassRadius` | `float` | px | corner radius; capsule resolved to `min(w,h)/2` | `frame.cornerRadiusPx` `:432` | `cornerRadiusDp = -1f` → `min(w,h)/2` (`Controller.kt:130,613-617`) |
| `refractionHeight` | `float` | px | width of the rim refraction band | `frame.refractionHeightPx` `:433` | `refractionHeightDp = 10f` (`Controller.kt:144`) |
| `refractionAmount` | `float` | px, **signed** | peak displacement at the rim; sign sets inward/outward | `frame.refractionAmountPx` `:435` | `refractionAmountDp = 12f` (`Controller.kt:148`); shipped materials pass negative (§1.8) |
| `depthEffect` | `float` 0/1 | unitless | adds the radial term to the optical direction | `if (frame.referenceDepthEffect) 1f else 0f` `:436` | `false` (`Controller.kt:152`) |
| `contentScale` | `float2` | unitless | backdrop-space magnification about `sampleCenter`; **only applies below 0.999** (§11.2) | `(frame.contentScaleX, frame.contentScaleY)` `:437` | `1f, 1f` (`Controller.kt:160,162`) |
| `contentOffset` | `float2` | px | post-scale translation of the sample | `(frame.contentOffsetXPx, frame.contentOffsetYPx)` `:438` | `0, 0` (`Controller.kt:164,166`) |
| `layerScale` | `float2` | unitless | View graphics-layer scale, re-applied inside the shader | `(frame.layerScaleX, frame.layerScaleY)` `:439` | `1f, 1f` (`Renderer.kt:58-59`) |
| `layerTranslation` | `float2` | px | View `translationX/Y` | `(frame.layerTranslationXPx, …)` `:440` | `0, 0` (`Renderer.kt:60-61`) |
| `toggleBackdropEnabled` | `float` 0/1 | unitless | enables the combined-toggle track layer | `:441` | `false` (`Controller.kt:663-665`) |
| `toggleFraction` | `float` | unitless 0..1 | thumb travel fraction | `:442` | `0f` (`Controller.kt:264`) |
| `toggleTrackColorOff` | `float4` | 0..1 straight RGBA | track colour at fraction 0 | `:443-449` | `TRANSPARENT` (`Controller.kt:268`) |
| `toggleTrackColorOn` | `float4` | 0..1 straight RGBA | track colour at fraction 1 | `:450-456` | `TRANSPARENT` (`Controller.kt:272`) |
| `toggleTrackSize` | `float2` | px | track width/height | `:457` | `0, 0` (`Controller.kt:275,278`) |
| `toggleInset` | `float` | px | hard-coded `2 * density` | `2f * frame.densityScale` `:458` | 2 dp |
| `toggleBlurRadius` | `float` | px | feather of the track coverage; shared with the backdrop blur radius | `frame.blurRadiusPx` `:459` | 20 dp (`Controller.kt:140`) |
| `togglePressProgress` | `float` | unitless 0..1 | drives the track's squash (not the body) | `frame.interactionProgress` `:460` | `0f` (`Controller.kt:640`) |
| `toggleUseSolid` | `float` 0/1 | unitless | replaces the backdrop read with `toggleSolidColor` | `:461` | `false` (`Controller.kt:661`) |
| `toggleSolidColor` | `float4` | 0..1 straight RGBA | solid backdrop replacement | `:462-468` | `TRANSPARENT` (`Controller.kt:662`) |
| `dispersion` | `float` | unitless, **switch** | `> 0.5` selects the seven-sample path | `frame.dispersion.coerceIn(0f,1f)` `:469` | `chromaticAberration = 0f` (`Controller.kt:290`) |
| `saturation` | `float` | unitless | luma-preserving saturation, applied post-sample | `frame.saturation` `:470` | `1.5f` (`Controller.kt:222`) |
| `brightness` | `float` | unitless, additive | added after contrast | `frame.brightness` `:471` | `0f` (`Controller.kt:225`) |
| `contrast` | `float` | unitless | gain pivoted at 0.5 | `frame.contrast` `:472` | `1f` (`Controller.kt:228`) |
| `displacementOnly` | `float` 0/1 | unitless | debug: return displaced backdrop only | `:473` | `false` (`Controller.kt:357`) |
| `tint` | `float4` | 0..1 straight RGBA | hue-tint source colour; `.a` is the blend base | `:474-480` | `TRANSPARENT` (`Controller.kt:233`) |
| `tintAlpha` | `float` | unitless | multiplier on `tint.a` | `:481` | `1f` (`Controller.kt:286`) |
| `surfaceColor` | `float4` | 0..1 straight RGBA | SrcOver surface overlay after tint | `:482-488` | `TRANSPARENT` (`Controller.kt:238`) |
| `g2Point0 … g2Point9` | `float2` ×10 | px, |centered| quadrant | G2 cubic control points, §3.1 | `G2.kt:26-42` via `:489-495` | recomputed when `(w,h,r)` changes (`Renderer.kt:733-739`) |

### 1.3 Stage C — highlight pass (`RPShader.kt:394-398`, uploaded `Renderer.kt:599-610`)

| symbol | type | unit | meaning | Kotlin value | default |
|---|---|---|---|---|---|
| `parityHighlight` | `float4` | mixed | `.x` = stroke gain, `.y` = stroke width px, `.zw` = `(cos,sin)` of the light angle | `(frame.highlightAlpha, frame.highlightWidthPx, cos θ, sin θ)` `:601` | `highlightAlpha = 0.45f` (`Controller.kt:298`), boosted by press (`Controller.kt:671`); `highlightWidthDp = 2f` (`:321`); `lightAngleDegrees = 245f` (`:325`) |
| `highlightStyle` | `float` | 0/1/2 | 0 Default, 1 Ambient, 2 Plain | `frame.referenceHighlightStyle.toFloat()` `:602` | `0` (`Controller.kt:242`); RN maps `ambient→1`, `plain→2`, else 0 (`ExpSurface.kt:140-146`) |
| `highlightFalloff` | `float` | unitless exponent | exponent on `|dot(gradient, light)|` | `frame.referenceHighlightFalloff` `:603` | `1f` (`Controller.kt:245`) |
| `highlightColor` | `float4` | 0..1 straight RGBA | stroke colour | `:604-610` | `WHITE` (`Controller.kt:249`) |

### 1.4 Stage D — inner shadow pass (`RPShader.kt:468`, uploaded `Renderer.kt:571-585`)

| symbol | type | unit | meaning | Kotlin value | default |
|---|---|---|---|---|---|
| `innerShadowParams` | `float4` | mixed | `.x` = alpha, `.y` = ring half-width px comp, `.z` = y offset px, `.w` unused (0) | `(frame.innerShadowStrength, 4*density*progress, 4*density*progress, 0)` `:579-585` | `innerShadowStrength = 0.18f` (`Controller.kt:310`) |

### 1.5 Stage E — outer shadow pass (`RPShader.kt:453`, uploaded `Renderer.kt:550-557`)

| symbol | type | unit | meaning | Kotlin value | default |
|---|---|---|---|---|---|
| `shadowParams` | `float4` | mixed | `.x` = alpha, `.y` = blur radius px, `.z` = y offset px, `.w` unused (0) | `(frame.outerShadowAlpha, frame.outerShadowRadiusPx, frame.outerShadowOffsetYPx, 0)` `:551-557` | `0f / 0dp / 0dp` (`Controller.kt:313,315,317`); RN materials set `0.1 / 24dp / 4dp` (`liquidGlass.ts:90`) |

### 1.6 Stage F — press glow pass (`RPShader.kt:436`, uploaded `Renderer.kt:660-668`)

| symbol | type | unit | meaning | Kotlin value | default |
|---|---|---|---|---|---|
| `pressGlow` | `float4` | mixed | `.x` = press amount, `.y` = glow radius px, `.zw` = pointer in shape-center px | `(pressAmount, min(w,h)*1.5, pressX - w/2, pressY - h/2)` `:662-668` | radius derived at `:661`; pointer defaults `0,0` (`Controller.kt:66-67`) |

### 1.7 Stage G — interactive overlay pass (`RPShader.kt:383`, uploaded `Renderer.kt:629-646`)

| symbol | type | unit | meaning | Kotlin value | default |
|---|---|---|---|---|---|
| `interactiveOverlay` | `float4` | 0..1 **premultiplied** | post-body SrcOver wash | `(r*basePremul, g*basePremul, b*basePremul, alpha)` with `basePremul = baseAlpha*(1-blackAlpha)`, `alpha = baseAlpha*(1-blackAlpha) + blackAlpha` `:639-646` | `TRANSPARENT / 0 / 0` (`Controller.kt:666-668`) |

### 1.8 Values the shipped materials actually pass

These are *dp* from the design-token table, and are what the current pixel comparisons were produced with
(`liquidGlass.ts`, one line per material):

| material | line | radius | blur | refractionHeight | refractionAmount | dispersion | highlightAlpha | highlightWidth | surfaceColor α | style |
|---|---|---:|---:|---:|---:|---|---:|---:|---|---|
| `surface` | `:90` | 20 | 2 | 12 | −24 | 0 | 0.5 | 0.5 | — | default |
| `preferencePanel` | `:92` | 22 | 16 | 24 | −48 | 0 | 0.38 | 0.5 | 0.6 (0.4 dark) | plain |
| `bar` | `:93` | 0 | 2 | 12 | −24 | 0 | 0.5 | 0.5 | 0.3 / 0.4 | default |
| `tabBar` | `:97` | 34 | 8 | 24 | −24 | 0 | 0.5 | 0.5 | 0.4 / 0.4 | default, depthEffect |
| `tabSelectionIdle` | `:99` | 24 | 0 | 10 | −14 | **1** | 0.5 | 0.5 | — | default |
| `tabSelectionInteractive` | `:100` | 27 | 0 | 10 | −14 | **1** | 1 | 0.5 | — | default |
| `sheet` | `:131` | 32 | 16 | 24 | −48 | 0 | 0.38 | 0.5 | 0.6 / 0.4 | plain |
| `dialog` | `:135` | 48 | 16 | 24 | −48 | 0 | 0.38 | 0.5 | 0.6 / 0.4 | plain, depthEffect |

`refractionAmount` is **negative** in every shipped material — the sign convention in §4.5.

### 1.9 Uniforms that exist but never reach this shader

`Uniforms.kt:23-111` is the *height-field* program's uniform set. These names are dead for
`REFERENCE_PARITY` — verified absent from `RPShader.kt` by search:

| name | where it *is* used | consequence |
|---|---|---|
| `bodyRefractionAmount` | only `Renderer.kt:370` (height field) | `frame.bodyRefractionAmountPx` is computed (`Controller.kt:635`) and never read; `reference optics` insets exclude it (`Renderer.kt:836-840`) |
| `motion` | `LFShaders.kt:139,157-159,178,199` | `frame.motionX/Y` (`Controller.kt:726-727`) has **no** optical effect |
| `noiseAlpha` | `LFShaders.kt:226-227` | `Controller.kt:294` default 0.015 does nothing here |
| `specularStrength`, `fresnelStrength` | `LFShaders.kt:210-223` | only used by the `!useShader` rim (`Renderer.kt:903-925`) |
| `pressAmount`, `pressPoint` | `LFShaders.kt:162-166` | parity uses `pressGlow` instead |

---

## 2. Coordinate model

### 2.1 Spaces

| space | definition | established at |
|---|---|---|
| provider space | provider view local px | `Recorder.kt`, `Controller.kt:762-784` |
| layer space | the padded `glassNode` bounds `0..layerWidth, 0..layerHeight` | `Renderer.kt:242-243` |
| shape space | `local = fragCoord − ORIGIN − halfSize`, centre at 0 | `RPShader.kt:283` |

`layerWidth = ceil(widthPx + insets.left + insets.right)`, `layerHeight = ceil(heightPx + insets.top + insets.bottom)` —
`Renderer.kt:241-243`. The glass rect occupies layer `[insets.left, insets.left+w] × [insets.top, insets.top+h]`;
**the shape origin is `(insets.left, insets.top)`, not `(0,0)`**.

### 2.2 layer ↔ provider

Recording (`Renderer.kt:247-269`):

```
translateX = insets.left - frame.relativeX
translateY = insets.top  - frame.relativeY
recording.translate(translateX, translateY); recording.drawRenderNode(providerNode)
```

with `frame.relativeX = relative[0] - recordedOriginX` (`Controller.kt:724-725`). The provider node's own
origin is that consumer's recorded origin, so for a provider point `P`:

```
layer(P) = P − relative + insets
provider(layer) = layer − insets + relative
```

Therefore `sampleCenter` (§2.3) reconstructs provider space exactly, and a glass centred in provider space
has its centre at `sampleCenter` in layer space.

### 2.3 The fragment chain (`RPShader.kt:282-323`, verbatim)

```
float2 halfSize = $SIZE * 0.5;
float2 local = fragCoord - $ORIGIN - halfSize;
float2 layerScale = max($LAYER_SCALE, float2(1e-4));
float2 shapeCenter  = $ORIGIN + halfSize;
float2 sampleCenter = $ORIGIN + halfSize + $LAYER_TRANSLATION;
float2 contentScale = $CONTENT_SCALE;
…
float2 layerSampleCoord     = sampleCenter + (fragCoord - shapeCenter + offset) * layerScale;
float2 refractedSampleCoord = mapContentCoord(layerSampleCoord, sampleCenter, contentScale) + $CONTENT_OFFSET;
```

with

```
float2 mapContentCoord(float2 coord, float2 center, float2 scale) {
    if (scale.x < 0.999 || scale.y < 0.999) return center + (coord - center) * scale;
    return coord;                                        // RPShader.kt:84-89
}
```

Reading order, for a reimplementation:

1. `fragCoord` is **layer space** — the `RenderNode`'s own display-list coordinate space, so no canvas
   translation affects it (`Renderer.kt:289` draws the node untranslated in shader terms).
2. `local` is shape space, centred on the shape, un-scaled, un-translated.
3. `offset` (refraction + dispersion, §4) is added **in layer space**, then multiplied by `layerScale`.
   So the physical displacement in provider px is `offset * layerScale`.
4. `contentScale` is applied about `sampleCenter`, not about the fragment.
5. `contentOffset` is added last, in layer px, **after** `contentScale` (the comment at `RPShader.kt:320-321`
   states this ordering is deliberate).

### 2.4 Where dp → px happens

Only in `GlassViewController.buildFrame()`; the shader receives px only.

| quantity | expression | line |
|---|---|---|
| density | `host.resources.displayMetrics.density` | `Controller.kt:609` |
| corner radius | `min(cornerRadiusDp * density, min(w,h)/2)`; `-1f` → `min(w,h)/2` | `Controller.kt:612-617` |
| blur | `blurRadiusDp * density` | `Controller.kt:630` |
| refraction height | `refractionHeightDp * density` | `Controller.kt:632` |
| refraction amount | `refractionAmountDp * density` | `Controller.kt:633` |
| body refraction (unused, §1.9) | `bodyRefractionAmountDp * density` | `Controller.kt:635` |
| content offset | `referenceSampleOffsetXDp/Y * density` | `Controller.kt:638-639` |
| toggle track size | `referenceToggleTrackWidthDp/HeightDp * density` | `Controller.kt:659-660` |
| outer shadow | `…RadiusDp * density`, `…OffsetYDp * density` | `Controller.kt:676-677` |
| highlight width | `highlightWidthDp * density` | `Controller.kt:678` |
| toggle inset | `2f * density` (hard-coded 2 dp) | `Renderer.kt:458` |
| inner shadow extent | `4f * density * progress` (hard-coded 4 dp) | `Renderer.kt:582-583` |
| SDF-lens shadows | `…Dp * density` | `Renderer.kt:760,764,769` |

### 2.5 Optical padding (`Renderer.kt:829-850`)

```
blurExtent    = blurRadiusPx * 3
refractExtent = |refractionAmountPx|
strokeExtent  = highlightWidthPx + 2
shadowExtent  = outerShadowRadiusPx * 3 + |outerShadowOffsetYPx|
margin        = blurExtent + refractExtent + strokeExtent + shadowExtent
insets.left   = margin + max(-contentOffsetXPx, 0)
insets.top    = margin + max(-contentOffsetYPx, 0)
insets.right  = margin + max( contentOffsetXPx, 0)
insets.bottom = margin + max( contentOffsetYPx, 0)
```

The four extents are **added**, not `max`-ed. The comment at `Renderer.kt:831-835` records that replacing
the sum with `max(...)` changed the interior by "roughly 0.8/255" on fixed-input device captures; the
workspace `AGENTS.md` entry for this invariant records the small-capsule MAE moving from 2.653
(`docs/performance/liquid-glass-reference-parity-results.md:46`) to 3.061 when the extents were `max`-ed.
Non-parity models use
`blurRadiusPx*2 + |refractionAmountPx| + |bodyRefractionAmountPx| + 4` per side (`Renderer.kt:852-856`).

---

## 3. Shape SDF and the G2 corners

### 3.1 Control points (`G2.kt:26-42`)

```
r  = cornerRadius.coerceIn(0, min(w,h)*0.5)
if (r <= 0.0001 || (w == h && r >= min(w,h)*0.5)) → FloatArray(20) all zero
tW = clamp((w*0.5 - r)/r, 0, 1)
tH = clamp((h*0.5 - r)/r, 0, 1)
local[0..19] = CornerBuilder().points(tW, tH)
for i in 0..9:
    px[i] = w*0.5 - r + local[2i]   * r
    py[i] = h*0.5 - local[2i+1]     * r
```

The `(w == h && r >= min/2)` and `r ≤ 0.0001` cases emit **zeros**, which is consistent only because
`g2Sdf` then takes the analytic branch (`RPShader.kt:162`). Note the two guards are written differently
(exact `w == h` in Kotlin vs `|halfSize.x − halfSize.y| < 0.001` in AGSL) — see §11.2.

The mapping `py = h/2 − local_y·r` is an **abs-centered** space, matching `q = abs(p)` in the shader:
the top and bottom edges both map to `q.y = h/2`, and increasing `local_y` moves toward the horizontal
centreline. This is not the same as the on-curve sense of `G2.path()` (which uses `y = local_y·r` measured
downward from the top edge, `G2.kt:64-88`); both are correct in their own space because the shader only
ever sees `q = abs(p)`. Do not feed `path()`'s coordinates to the shader, or vice versa.

### 3.2 Corner solver (`G2.kt:95-180`)

Fixed angles and constants: `extendedFraction = 2/3` and `arcFraction = 0.5` (`G2.kt:96-97`), so
`θ = (1 − 0.5)·π/4 = 22.5°` (`G2.kt:99`); `SQRT_2 = 1.4142135623730951`, `INV_SQRT_2 = 0.7071067811865476`,
`PI_OVER_FOUR = 0.7853981633974483` (`G2.kt:204-206`).

With `c = cos θ`, `s = sin θ`, `C = c²`, `S = s²`, `cot = 1/tan θ` (`G2.kt:100-112`):

```
k0 = 27·(√2 − 6c + 6√2·C − 4C·c)·cot + 2s·(−9 + 2(√2 − 2s)·S·s + 2√2·c·(9 + S) − 2C·(9 + 2S))
k1 = −81·(−2 + √2 + 4(−1 + √2)c + 2(−2 + √2)C)·cot − 4s·(−9 + 9√2 + √2·S·s + (−2 + √2)c·(9 + S))
k2 = 9·(9(−4 + 3√2 + (−6 + 4√2)c)·cot + (−6 + 4√2)s)
k3 = 27·(10 − 7√2)·cot
```

Evaluating these at `θ = 22.5°` gives (derived by evaluating `G2.kt:106-111`; not stored in the repo):
`k0 = −3.3374073877457655`, `k1 = 12.515016653380224`, `k2 = −15.727860337816827`, `k3 = 6.551298552220698`.

`even(t)` — used when `tW == tH` (`G2.kt:114-140`):

```
k     = (2/3)·t
κ     = solveCubic(k3, k2, k1 + 8·(−k)·S·s, k0)
x3 = 1/√2 + (−1/√2 + s)/κ
y3 = 1 − 1/√2 + (1/√2 − c)/κ
x2 = x3 − y3·cot
x1 = x2 − 1.5·κ·y3²/S
x0 = −k
x6 = 1 − y3 ; y6 = 1 − x3 ; y7 = 1 − x2 ; y8 = 1 − x1 ; y9 = 1 − x0
a  = 1.5κ ; g = C − S ; c_ = −(c·(y6−y3) − s·(x6−x3))
λ  = (−g + √(g² − 4a·c_)) / (2a)
(x4,y4) = (x3 + λc, y3 + λs)
(x5,y5) = (x6 − λs, y6 − λc)
points  = [x0,0, x1,0, x2,0, x3,y3, x4,y4, x5,y5, x6,y6, 1,y7, 1,y8, 1,y9]
```

`uneven(tH, tV)` — used when `tW != tH` (`G2.kt:142-179`): two separate cubics are solved, `κ3` from
`kH = (2/3)tH` and `κ6` from `kV = (2/3)tV` (note the argument order at `G2.kt:33`
`CornerBuilder().points(tW, tH)` fed into `points(tH, tV)`); then

```
x3,y3,x2,x1,x0   from κ3 with kH          x3',y3',x2',x1',x0' from κ6 with kV
x6 = 1 − y3' ; y6 = 1 − x3' ; y7 = 1 − x2' ; y8 = 1 − x1' ; y9 = 1 − x0'
a  = 1.5κ3 ; b = 1.5κ6 ; g = C − S
c_ = −(c·(y6−y3) − s·(x6−x3)) ; d = s·(y6−y3) − c·(x6−x3)
p  = 2·d/b ; q = g³/(a·b²) ; r = (a·d² + c_·g²)/(a·b²)
λ6 = solveQuartic(p, q, r)
λ3 = (−d − b·λ6²)/g
(x4,y4) = (x3 + λ3·c, y3 + λ3·s)
(x5,y5) = (x6 − λ6·s, y6 − λ6·c)
```

`solveCubic` (`G2.kt:182-188`) is Cardano with `f = (3c/a − b²/a²)/3`,
`g = (2b³/a³ − 9bc/a² + 27d/a)/27`, `h = g²/4 + f³/27`, and
`x = ∛(−g/2 + √h) + ∛(−g/2 − √h) − b/(3a)` — it takes **no** branch selection and will produce a complex
root's real part (via `cbrt` of a negative) when `h < 0`. `solveQuartic` (`G2.kt:190-202`) is the
depressed-quartic trigonometric form with `u = √(2z − p)` and
`λ = (u − √(u² − 4(z + q/2u)))/2`.

Reference vectors (derived by evaluating the above; useful as unit tests):

| shape | `g2Point0` … `g2Point9` |
|---|---|
| 320×120, r=40 (both `t = 1`) | (93.3333,60.0) (116.1481,60.0) (127.2021,60.0) (136.5378,56.1330) (145.8586,52.2722) (152.8242,44.8229) (156.4565,36.0537) (160.0,27.4989) (160.0,18.5841) (160.0,6.6667) |
| 200×56, r=28 (capsule end, `tW=1`, `tH=0`) | (53.3333,28.0) (69.3036,28.0) (77.0415,28.0) (83.5764,25.2931) (90.5918,22.3873) (95.3906,16.7060) (97.8776,10.7017) (100.0,5.5778) (100.0,1.2783) (100.0,0.0) |
| 240×240, r=48 (`t = 2`) | (40.0,120.0) (67.3777,120.0) (80.6425,120.0) (91.8453,115.3596) (102.4874,110.9515) (110.9515,102.4874) (115.3596,91.8453) (120.0,80.6425) (120.0,67.3777) (120.0,40.0) |
| any circle (`w==h`, `r ≥ h/2`) or `r = 0` | all twenty zeros |

### 3.3 Nearest point on a cubic (`RPShader.kt:105-119`)

```
t = clamp(dot(p − a, d − a) / max(dot(d − a, d − a), 1e-5), 0, 1)      // chord guess
repeat 5 times:
    q  = B(t) − p ; d1 = B'(t) ; d2 = B''(t)
    den = dot(d1,d1) + dot(q,d2)
    if |den| > 1e-5:  t = clamp(t − dot(q,d1)/den, 0, 1)
tangent = B'(t) ; return B(t)
```

`B` is the Bernstein cubic, `B' = 3u²(b−a) + 6ut(c−b) + 3t²(d−c)`,
`B'' = 6(1−t)(c−2b+a) + 6t(d−2c+b)` (`RPShader.kt:91-103`). Five Newton steps on the squared-distance
objective, clamped to `[0,1]`, no dedup between segments.

### 3.4 `g2Sdf` — where the distance comes from (`RPShader.kt:161-191`)

```
if (radius < 0.001 || (|halfSize.x − halfSize.y| < 0.001 && radius >= min(halfSize.x,halfSize.y) − 0.001))
        return roundedRectSdf(...)                         // analytic
q = abs(p)
if (q.x > c0.x && q.y > c9.y) {                            // corner region
    closest/tangent = argmin over the three cubics of |q − B(t)|²
    cross   = tangent.x·(q.y − closest.y) − tangent.y·(q.x − closest.x)
    inside  = cross < 0
    distance = √max(best, 0)
    outward  = distance > 1e-5 ? (inside ? normalize(closest − q) : normalize(q − closest))
                               : normalize(−tangent.y, tangent.x)
    normal   = outward * sign(p)      // per-axis sign, RPShader.kt:166
    return inside ? −distance : distance
}
return roundedRectSdf(p, halfSize, radius, normal)         // straight edges
```

`roundedRectSdf` is the standard Inigo-Quilez box (`RPShader.kt:121-137`, mirrored in `Math.kt:32-45` for
the height-field model), negative inside. `sign(p)` is rebuilt by hand at `RPShader.kt:166` because AGSL
`sign(0)` handling is not relied on.

**Consequence:** the outline is *not* one analytic surface. In the corners it is the G2 cubics; over the
straight runs it is the analytic rounded rect. The branch predicate `q.x > c0.x && q.y > c9.y` is a
rectangle test, not the curve's tangent line, so `sd` and its gradient are only approximately continuous
across it (§11.2).

### 3.5 The optical gradient (`RPShader.kt:139-152`, called at `:307` and `:419`)

```
corner    = abs(p) − (halfSize − radius)
if (corner.x >= 0 || corner.y >= 0):
    outside = max(corner, 0) ; if |outside| < 1e-6 → (0,0)
    direction = outside / |outside|
else:
    horizontal = step(corner.y, corner.x)      // 1 when corner.x >= corner.y
    direction  = (horizontal, 1 − horizontal)
return direction * sign(p)
```

It is a **unit analytic rounded-rect gradient**, evaluated with a *scaled* radius
`gradRadius = min(radius * 1.5, min(halfSize.x, halfSize.y))` (`RPShader.kt:306`, `:418`) — the G2 points
deliberately do not participate in the direction (`RPShader.kt:304-306`). `point` inside the flat body
returns a pure ±x/±y axis, which is what produces the flat, edge-perpendicular refraction over the
straight runs.

### 3.6 Distance → refraction depth

`depth = max(−sd, 0)` (`RPShader.kt:299`), in px. Inside the shape, `depth` is the distance to the G2
outline in the corners and to the analytic outline on the straight runs. `depth` is then converted by
`circleMap` (§4).

---

## 4. Refraction

### 4.1 The two terms (`RPShader.kt:298-319`)

```
float depth = max(-sd, 0.0);
float displacement = 0.0;
if ($REFRACTION_HEIGHT > 0.5 && depth < $REFRACTION_HEIGHT) {
    displacement = circleMap(1.0 - depth / $REFRACTION_HEIGHT) * $REFRACTION_AMOUNT;
}
float2 offset = opticalGradient * displacement;
```

which is exactly:

```
displacement(depth) = (1 − √(1 − u²)) · A ,   u = clamp(1 − depth/H, 0, 1)
offset              = ĝ · displacement
```

with `H = refractionHeight` (px), `A = refractionAmount` (px, signed), `ĝ` the unit gradient of §3.5.

### 4.2 `circleMap` (`RPShader.kt:79-82`)

```
circleMap(x) = 1 − √(max(1 − x², 0))        domain: clamp(x,0,1) → [0,1] ; range [0,1]
```

| `x` | 0 | 0.25 | 0.5 | 0.75 | 1 |
|---|---|---|---|---|---|
| `circleMap(x)` | 0 | 0.030777 | 0.133975 | 0.338562 | 1 |

Monotone increasing; `d/dx = x/√(1−x²)` → ∞ at `x = 1`, so the displacement has an infinite slope at the
silhouette. `Math.kt:122-126` implements the same function for the height-field model with the argument
`1 − edgeDistance/H` already folded in.

### 4.3 Which quantity scales what

| quantity | scaled by | line |
|---|---|---|
| `depth` | nothing; clamped to `H` by the `depth < $REFRACTION_HEIGHT` gate | `RPShader.kt:301` |
| `u = 1 − depth/H` | `H` only (band width) | `RPShader.kt:302` |
| `displacement` | `circleMap(u) ∈ [0,1]` × **`refractionAmount`** | `RPShader.kt:302` |
| `offset` | `displacement` × unit gradient | `RPShader.kt:319` |
| dispersion spread | `offset × layerScale × intensity` | `RPShader.kt:332` |
| `bodyRefractionAmount` | **nothing** — not a uniform of this program (§1.9) | — |
| `toggleBlurRadius` | the toggle track's feather only | `RPShader.kt:234` |

`H` never scales `A`; a wider band with the same `A` produces the same peak offset over a longer run.
`A` never scales `H`.

### 4.4 `depthEffect` (`RPShader.kt:311-318`)

```
if ($DEPTH_EFFECT > 0.5) {
    L = length(local)
    if (L > 1e-6) {
        G = opticalGradient + local / L
        if (|G| > 1e-6) opticalGradient = G / |G|
    }
}
```

It renormalises the sum of the outward rect gradient and the radial outward direction into a unit vector.
`depthEffect` changes only the **direction**, never the magnitude.

### 4.5 Sign conventions

* `opticalGradient` points **outward** from the shape (positive `sgd` direction).
* Positive `A` therefore samples **further out** at the rim; negative `A` samples **inward**. The comment at
  `RPShader.kt:324-329` and the renderer's `:434` state the reference samples at
  `screenCoord + distance · outwardNormal`.
* Every shipped material passes a **negative** `refractionAmount` (`liquidGlass.ts:90-136`, e.g. `−24`,
  `−48`, `−14`), i.e. the glass magnifies by pulling the rim's sample toward the interior.
* Dispersion is **not** disabled by a negative `A`: the gate is
  `$DISPERSION > 0.5 && abs(displacement) > 0.001` (`RPShader.kt:330`), and the direction is carried by
  the signed `offset`.

### 4.6 Final source offset

```
sampleCoord = sampleCenter + (fragCoord − shapeCenter + offset) · layerScale
              → mapContentCoord(…, sampleCenter, contentScale) + contentOffset
```

With `layerScale = 1`, `contentScale = 1`, `contentOffset = 0`, and `layerTranslation = 0` this reduces to
the doc's form: `screenCoord + displacement · gradient`.

---

## 5. Dispersion

Gate: `$DISPERSION > 0.5` **and** `abs(displacement) > 0.001` (`RPShader.kt:330`). It is a switch, not a
strength (`RPShader.kt:328-329`); `dispersion` is additionally clamped to `[0,1]` by the renderer
(`Renderer.kt:469`) and by the RN setter (`ExpSurface.kt:117`).

### 5.1 Spread term (`RPShader.kt:331-332`)

```
intensity = (local.x · local.y) / max(halfSize.x · halfSize.y, 1e-4)
dispersed = offset · layerScale · intensity
```

### 5.2 The seven taps (`RPShader.kt:333-339`)

| sample | offset multiplier | position |
|---|---:|---|
| red | `+1` | `refractedSampleCoord + dispersed` |
| orange | `+2/3` | `+ dispersed·0.6666667` |
| yellow | `+1/3` | `+ dispersed·0.3333333` |
| green | `0` | `refractedSampleCoord` |
| cyan | `−1/3` | `− dispersed·0.3333333` |
| blue | `−2/3` | `− dispersed·0.6666667` |
| purple | `−1` | `− dispersed` |

### 5.3 Channel weights (`RPShader.kt:347-351`)

```
rgb.r = red.r/3.5 + orange.r/3.5 + yellow.r/3.5 + purple.r/7.0
rgb.g = orange.g/7.0 + yellow.g/3.5 + green.g/3.5 + cyan.g/3.5
rgb.b = cyan.b/3.0 + blue.b/3.0 + purple.b/3.0
alpha = (red.a + orange.a + yellow.a + green.a + cyan.a + blue.a + purple.a) / 7.0     // :352
```

Each channel's weights sum to exactly 1: `3·(1/3.5) + 1/7 = 1`, `1/7 + 3·(1/3.5) = 1`, `3·(1/3) = 1`.
The kernel is therefore a per-channel partition of unity, not a blur of the alpha-weighted mean.

All seven are premultiplied reads; each is un-premultiplied with
`color.a > 1e-4 ? rgb/a : float3(0)` (`RPShader.kt:210-212`) before weighting. Only the **green** sample's
alpha is *not* used alone — alpha is the arithmetic mean of all seven (`:352`).

### 5.4 The colour matrix that follows (`RPShader.kt:193-208`)

```
invSat = 1 − saturation
r = 0.213·invSat ; g = 0.715·invSat ; b = 0.072·invSat
t  = 0.5 − contrast·0.5 + brightness
cs = contrast·saturation ; cr = contrast·r ; cg = contrast·g ; cb = contrast·b

out.r = (cr+cs)·c.r + cg·c.g + cb·c.b + t
out.g = cr·c.r + (cg+cs)·c.g + cb·c.b + t
out.b = cr·c.r + cg·c.g + (cb+cs)·c.b + t
```

Rec.709 luma weights (0.213/0.715/0.072), contrast pivoted at 0.5, brightness added afterwards. Applied
identically on the non-dispersion branch (`RPShader.kt:356`).

### 5.5 After the matrix (`RPShader.kt:359-378`)

```
if (displacementOnly > 0.5) → (sampled.rgb · coverage, coverage)

tint.a = clamp(tint.a · tintAlpha, 0, 1)
if tint.a > 0.001:
    color = mix(color, applyHueTint(color, tint.rgb), tint.a)     // hue from tint, S/V from color
    color = mix(color, tint.rgb, 0.75 · tint.a)
αs = clamp(sampled.a, 0, 1) ; αu = clamp(surfaceColor.a, 0, 1)
premultiplied = color·αs·(1−αu) + surfaceColor.rgb·αu
outAlpha      = αu + αs·(1−αu)
return (premultiplied·coverage, outAlpha·coverage)
```

`applyHueTint` is `hsvToRgb(src.hue, dst.saturation, dst.value)` (`RPShader.kt:275-279`) over the
`rgbToHsv`/`hsvToRgb` pair at `:243-273`. The surface overlay is a premultiplied SrcOver of
`surfaceColor` at αu over `color` at αs (`RPShader.kt:372-377`).

`coverage = 1 − smoothstep(−0.5, 0.5, sd)` (`RPShader.kt:295`): a **1 px** antialiased band centred on the
outline; `coverage <= 0.001` returns transparent black (`:296`).

---

## 6. Blur

### 6.1 Kernel (`BlurShader.kt:40-54`)

`count = 16`. Golden-angle spiral:

```
φ = π·(3 − √5) = 2.399963229728653 rad
for i in 0..15:
    t      = (i + 0.5)/16
    radius = 3·√t                     // disc radius in units of blurRadiusPx
    angle  = i·φ
    x = radius·cos(angle) ; y = radius·sin(angle)
    w = exp(−0.5·(x² + y²))           // σ = 1 in these units
weights are normalised so Σw = 1        // BlurShader.kt:50-53
```

Effective support: `3 · blurRadiusPx` px; the Gaussian's σ equals `blurRadiusPx` px. The 16 taps, formatted
as the generated source emits them (`%.8f`, `BlurShader.kt:56`):

| i | x | y | w |
|---:|---:|---:|---:|
| 0 | 0.53033009 | 0.00000000 | 0.24791448 |
| 1 | −0.67731656 | 0.62047746 | 0.18713567 |
| 2 | 0.10367416 | −1.18131354 | 0.14125741 |
| 3 | 0.85371366 | 1.11351829 | 0.10662669 |
| 4 | −1.56666956 | −0.27712179 | 0.08048605 |
| 5 | 1.48408617 | −0.94405414 | 0.06075406 |
| 6 | −0.49639778 | 1.84657500 | 0.04585957 |
| 7 | −0.94668440 | −1.82278321 | 0.03461662 |
| 8 | 2.05392648 | 0.75009066 | 0.02612999 |
| 9 | −2.13676826 | 0.88202688 | 0.01972395 |
| 10 | 1.03006350 | −2.20118586 | 0.01488842 |
| 11 | 0.76119072 | 2.42679597 | 0.01123837 |
| 12 | −2.29423768 | −1.32955763 | 0.00848317 |
| 13 | 2.69140195 | −0.59169717 | 0.00640343 |
| 14 | −1.64252071 | 2.33631670 | 0.00483356 |
| 15 | −0.37946032 | −2.92826909 | 0.00364856 |

`Σw = 1.00000000`; max tap radius `2.95275295` (the largest tap sits just inside `3·σ`).

Generated body (`BlurShader.kt:26-34`):

```
float4 sum = float4(0.0);
sum += content.eval(clamp(coord + float2(x_i, y_i) * blurRadiusPx, float2(0.5), sourceSizePx - float2(0.5))) * w_i;   // ×16
return half4(sum);
```

`clamp` to `[0.5, SIZE − 0.5]` is per tap, so the rim is edge-extended, not transparent.

### 6.2 Radius parameterisation and gating

| gate | expression | line |
|---|---|---|
| radius in px | `blurRadiusPx = blurRadiusDp · density` | `Controller.kt:630` |
| no prep at all | `blurRadiusPx < 0.5` → return `null` | `Renderer.kt:524` |
| shared provider node | only for `blurDp` within `0.01` of `{2, 8, 16}` dp | `Recorder.kt:238,572` |
| shared node cache key | `radiusPx.toBits()`, exact float bits | `Recorder.kt:248` |
| shared node budget | `width·height·4` bytes, `64 MiB` cap | `Recorder.kt:264-269,573-574` |
| prep skipped | `frame.backdropAlreadyBlurred` (shared node in use) | `Renderer.kt:509`, `Controller.kt:570-573` |

### 6.3 Position in the effect chain

```
prep   = ReferenceBackdropBlurShader effect   (blur first)
effect = RenderEffect.createChainEffect(runtimeEffect, prep)     // Renderer.kt:511-518
node.setRenderEffect(effect)                                     // Renderer.kt:275-278
```

`createChainEffect(outer, inner)` applies `inner` first, so the **blur runs before the optical shader**;
all seven dispersion reads sample the blurred layer. This is the stated purpose of the separate pass
(`BlurShader.kt:10-12`). Saturation is **not** in the prep for this model — it is applied in-shader after
the seven samples (`RPShader.kt:353`, comment `Renderer.kt:502-508`). `RenderEffect.createBlurEffect` +
`ColorMatrix` saturation is used only by the height-field / SDF-lens models and by the `!useShader` tier
(`Renderer.kt:801-827`, called at `:273`, `:409`, `:788`).

---

## 7. Highlight

Program: `RPShader.kt:394-432`, drawn by `Renderer.kt:591-619`.

### 7.1 Geometry

```
halfSize  = SIZE/2 ; local = fragCoord − ORIGIN − halfSize
sd        = g2Sdf(local, halfSize, RADIUS, normal)
if (sd > 0.5) return 0                                  // :404 — hard cull outside
edgeAA    = 1 − smoothstep(−0.5, 0.5, sd)               // :405
strokeHalf = max(ceil(parityHighlight.y), 0.5)          // :410  band is ±ceil(width) px
sigma      = max(parityHighlight.y · 0.5, 0.01)         // :411
rootTwoSigma = 1.41421356237 · sigma                    // :412
stroke = 0.5 · ( erf((strokeHalf − sd)/rootTwoSigma)
               − erf((−strokeHalf − sd)/rootTwoSigma) ) // :413-416
stroke *= edgeAA                                        // :417
```

The band is centred **on the outline** (`sd = 0`) and is `2·ceil(widthPx)` px wide, matching the
"centered stroke of `ceil(widthPx)*2`" in the comment (`RPShader.kt:407-409`). `sigma = widthPx/2` is the
Gaussian mask blur, and the `erf` difference is the analytic 1-D Gaussian integral over that band, i.e.
the blurred stroke evaluated along the SDF normal instead of by a mask filter.

`erf` is Abramowitz–Stegun 7.1.26 (`RPShader.kt:154-159`):

```
x = |v| ; t = 1/(1 + 0.47047·x)
y = 1 − (((0.3480242·t − 0.0958798)·t + 0.7478556)·t · exp(−x·x))
erf(v) = sign(v)·y
```

(The coefficients are the standard `p = 0.47047`, `a₁ = 0.3480242`, `a₂ = −0.0958798`,
`a₃ = 0.7478556`; maximum absolute error ≈ 2.5e-5.)

### 7.2 Light direction and falloff

```
gradRadius      = min(RADIUS · 1.5, min(halfSize.x, halfSize.y))     // :418
gradient        = roundedRectGradient(local, halfSize, gradRadius)   // :419
facing          = dot(gradient, normalize(parityHighlight.zw))       // :420
directionIntensity = pow(abs(facing), max(highlightFalloff, 0.001))  // :422
alpha           = clamp(stroke · parityHighlight.x, 0, 1)            // :423
```

`parityHighlight.zw = (cos θ, sin θ)` with `θ = radians(lightAngleDegrees)` (`Renderer.kt:600-601`), so the
vector is already unit length and `normalize` is a no-op. In screen coordinates `+y` is **down**, so
`lightAngleDegrees = 45` points down-right; the controller default is `245` (`Controller.kt:325`) while the
RN prop default is `45` when the material omits `highlightAngle` (`GlassSurface.tsx:462`).

### 7.3 The three styles (`RPShader.kt:424-430`)

| style | uniform | output | blend (`Renderer.kt:613-617`) |
|---|---|---|---|
| 0 Default | `highlightStyle ≤ 0.5` | `h = clamp(directionIntensity·alpha, 0, 1)`; `(color.rgb·h, h)` | `PorterDuff.Mode.ADD` |
| 1 Ambient | `0.5 < style < 1.5` | `brightSide = step(0, facing)`; `a = clamp(directionIntensity·alpha, 0, 1)`; `(color.rgb·brightSide·a, a)` | `null` → SrcOver |
| 2 Plain | `style > 1.5` | `h = alpha` (no directional term); `(color.rgb·h, h)` | `ADD` |

Ambient is the only SrcOver style; because `brightSide = 0` on the dark hemisphere the output there is
`(0,0,0,a)` — a black rim at the same alpha, which is how the "light/dark hemisphere" pair is produced.
The paint is `Paint(ANTI_ALIAS_FLAG)` with `style = FILL` (`Renderer.kt:132`), and `paint.shader` is set to
the `RuntimeShader` for the duration of one `drawRect` (`:699-704`).

---

## 8. Shadows

Both shadow programs are geometry-only: they never read `content`, and the `RenderEffect` route is not
used — each is a `Paint`-bound `RuntimeShader` over a rect (`Renderer.kt:679-705`).

### 8.1 Outer (`RPShader.kt:452-465`, uploaded `Renderer.kt:550-557`)

```
local     = fragCoord − ORIGIN − halfSize − (0, shadowParams.z)      // sample shifted by −offsetY
sd        = g2Sdf(local, halfSize, RADIUS, normal)
sigma     = max(shadowParams.y / 3, 1)                               // px
elementSd = g2Sdf(local + (0, shadowParams.z), halfSize, RADIUS, n)  // unshifted shape
outside   = smoothstep(−1, 1, elementSd)                             // 1 outside, 0 inside
alpha     = shadowParams.x · 0.5 · exp(−0.5·sd²/sigma²) · outside
return (0, 0, 0, alpha)
```

| property | value | line |
|---|---|---|
| radius semantics | Gaussian σ = `outerShadowRadiusPx / 3` (px), floor 1 px — i.e. the "radius" is a 3σ extent | `:459` |
| amplitude | `alpha · 0.5` — halved | `:462` |
| offset | applied as `−offsetY` inside the sample; positive `.z` moves the shadow **down** | `:456` |
| clipping | culled only by the Gaussian itself; the pass's rect is `max(radius,3) + |offsetY| + 1` beyond the glass rect | `Renderer.kt:691-693` |
| occlusion | `outside` mask at 1 px AA: the shadow never darkens inside the shape | `:460-461` |
| blend | SrcOver black, `xfermode = null` | `Renderer.kt:558` |
| draw order | **before** the body | `Renderer.kt:280-282` |

### 8.2 Inner (`RPShader.kt:467-481`, uploaded `Renderer.kt:571-585`)

```
shapeSd   = g2Sdf(local, halfSize, RADIUS, n)
clip      = 1 − smoothstep(−0.5, 0.5, shapeSd)                       // 1 px AA inside mask
shiftedSd = g2Sdf(local − (0, innerShadowParams.z), halfSize, RADIUS, n2)
sigma     = max(innerShadowParams.y, 0.5)                            // px, NOT divided by 3
ring      = smoothstep(−sigma, sigma, shiftedSd)                      // 0 inside shifted, 1 outside
alpha     = clip · ring · innerShadowParams.x
return (0, 0, 0, alpha)
```

| property | value | line |
|---|---|---|
| alpha | `innerShadowStrength` verbatim, no halving | `:479`, `Renderer.kt:581` |
| ring width | `σ = 4 dp · density · progress` (px); `.y` and `.z` are set to the same value | `Renderer.kt:582-584` |
| offset | `local − (0, z)`: the ring is centred on a silhouette displaced by `+z` | `:476` |
| progress coupling | `progress = interactionProgress` for profiles 1–3, else `1f` | `Renderer.kt:573-578` |
| clipping | multiplied by the AA'd inside mask — strictly inside the shape | `:474,479` |
| blend | SrcOver black | `Renderer.kt:586` |
| draw order | after the body, before press glow / overlay / highlight | `Renderer.kt:292-305` |

`.w` of both param vectors is uploaded as `0f` and never read (`Renderer.kt:556`, `:584`).

### 8.3 The `!useShader` rim (API 31–32 and scrim tiers)

`drawRim` (`Renderer.kt:903-925`), stroke width `highlightWidthPx`, path = `G2RoundedRectangle.path()`
for `REFERENCE_PARITY` (`Renderer.kt:882-883`), `LinearGradient` from
`(cx + dx·reach, cy + dy·reach)` to `(cx − dx·reach, cy − dy·reach)` with
`reach = max(w,h)/2`, colours `α, 0.08α, 0.55α` white at stops `0, 0.5, 1`. That gradient is a legacy
fallback, not the reference highlight.

---

## 9. Pass composition order for one consumer

`GlassViewController.draw()` (`Controller.kt:525-606`) → `renderer.drawEffectGlass(...)`
(`Renderer.kt:235-313`). For `opticsModel == REFERENCE_PARITY`, `tier == SHADER`, API 33+,
`useShader = true`:

| # | operation | source | blend | footprint |
|---|---|---|---|---|
| 0 | compute `opticalInsets`, layer size; record `glassNode` = provider node translated by `(insets.left − relativeX, insets.top − relativeY)` | `Renderer.kt:241-269` | — | full padded layer |
| 1 | build blur prep (`≥0.5 px`) and `createChainEffect(optical, blur)`; `node.setRenderEffect` | `:270-278`, `:509-518` | — | full padded layer |
| 2 | **outer shadow** `drawRect` with `OUTER_SHADOW_SOURCE`, only if `outerShadowAlpha > 0` | `:280-282`, `:542-560` | SrcOver black | glass rect + `max(R,3)+|Δy|+1` |
| 3 | **body**: `canvas.drawRenderNode(glassNode)` after `translate(−insets.left, −insets.top)`; no `clipPath` when `useShader` | `:284-290` | SrcOver (premultiplied output of §5.5) | glass rect, coverage-masked |
| 4 | **inner shadow**, if `innerShadowStrength > 0` | `:293-295`, `:563-588` | SrcOver black | glass rect + 1 px |
| 5 | **press glow**, if `interactionProfile == 0 && pressAmount > 0.001` | `:296-298`, `:652-671` | `ADD` | glass rect + 1 px |
| 6 | **interactive overlay**, if `overlayAlpha > 0.001 || overlayBlackAlpha > 0.001` | `:299-301`, `:622-649` | SrcOver (premultiplied uniform) | glass rect + 1 px |
| 7 | **highlight**, if `highlightAlpha > 0` | `:302-304`, `:591-619` | `ADD` unless style 1 → SrcOver | glass rect + 1 px |
| 8 | tint fill + rim, **only if `!useShader`** | `:307-312`, `:897-925` | SrcOver | shape path |

Notes that matter for reproduction:

* Step 2 is drawn **before** the body because the body is opaque-ish inside the shape; the outer shadow is
  additionally masked to `elementSd > 0`, so it survives only outside.
* Steps 4–7 are `drawRect` calls whose rect coordinates are expressed in **layer space**
  (`left = max(0, insets.left − reach) …`, `Renderer.kt:691-697`) while the canvas is translated by
  `(−insets.left, −insets.top)` at `:701`. The net effect is that the shader's `fragCoord` remains in layer
  space, identical to the body pass — do not feed view-local coordinates to these programs.
* `referenceLightPassSource` strips the `uniform shader content;` declaration (`Renderer.kt:707-708`), so
  the five light programs compile without a backdrop sampler and can be drawn without the provider node.
  Each light program is `SOURCE.substringBefore("float4 sampleToggleCombinedBackdrop")` — i.e. it still
  contains every uniform declaration plus `circleMap … erfApprox, g2Sdf, applyColorControls, unpremultiply`
  (`RPShader.kt:382,394,435,452,467`).
* `setReferenceGeometry` skips the 14 G2/uniform uploads when `(insets.left, insets.top, w, h, radius)` is
  unchanged (`Renderer.kt:711-731`); it also forces `contentScale = (1,1)` for light passes (`:722`).
* Blend modes are exact `PorterDuff` modes on a `Paint` with `ANTI_ALIAS_FLAG`, `Style.FILL`
  (`Renderer.kt:132`); `xfermode` is reset to `null` before each non-ADD pass (`:558,586,647`).

Passes **not** present in this model: no rim, no tint fill, no noise, no specular/fresnel — those live in
step 8 only (API 31–32 / scrim) or in the height-field program.

---

## 10. Interaction terms

### 10.1 Springs (`Controller.kt:984-991`)

| profile | stiffness | damping | regime | line |
|---|---:|---:|---|---|
| 0 (button) | 300 | 0.5 | under-damped | `:987-988`, `:851-853` |
| 1/2/3 (toggle/slider/tab) | 1000 | 1.0 | critically damped | `:989`, `:852` |

Closed form (`Controller.kt:848-923`): with `ω = √k`, `x0 = start − target`, `v0 = startVelocity`,

```
damping ≥ 1:  offset = x0·e^{−ωt} + (v0 + ωx0)·t·e^{−ωt}
              vel    = −ωx0·e^{−ωt} + (v0 + ωx0)·(e^{−ωt} − ωt·e^{−ωt})
damping < 1:  ωd = ω√(1−ζ²) ; decay = e^{−ζωt}
              b0 = (v0 + ζωx0)/ωd
              offset = x0·decay·cos(ωd t) + b0·decay·sin(ωd t)
```

Settling: `|offset| < 0.003` and `|vel| < 0.003` → snap to target (`Controller.kt:909-921`, threshold
`:990`). Drag uses the same solver with `ζ = 0.5` through `springValue` (`:967-984`) and is **snapped**
while the pointer is down (`:877-885`).

### 10.2 What reaches the shader

| input | path to the shader | effect |
|---|---|---|
| `pressAmount` | `frame.interactionProgress = max(interactionProgress, pressAmount)` (`Controller.kt:640`) | profile 1/2: scales `refractionHeight`, `refractionAmount`, `highlightAlpha`, `innerShadow`, `outerShadow` by `progress` (`:689-693`); profile 3: zeroes blur, scales the same four (`:705-708`) |
| `pressAmount` | `frame.pressAmount` (`:721`) | `pressGlow.x` → additive wash `(0.08 + 0.15·glow)·press·coverage` (`RPShader.kt:447`) |
| `pressAmount` | `frame.highlightAlpha = highlightAlpha·(1 + pressAmount·0.4)` (`:671`) | stroke gain, clamped to 1 at `RPShader.kt:423` |
| pointer `pressX/pressY` | `pressGlow.zw = (pressX − w/2, pressY − h/2)` (`Renderer.kt:666-667`) | `glow = 1 − smoothstep(r/2, r, |local − ptr|)`, `r = min(w,h)·1.5` (`:661`, `RPShader.kt:444-446`) |
| drag | `host.translationX = minDim·tanh(0.05·dragX/minDim)` (`Controller.kt:932-933`) | re-enters as `layerTranslation`, compensated in the sample chain (`RPShader.kt:291,322`) |
| press/scale | `interactionScale()` (`Controller.kt:947-965`): profile 0 → `1 + (4/48)·press + (4/48)·|cosθ·d/maxDim|·cap`; profile ≠0 → `1 + 0.025·press` | `layerScale`, multiplies the refracted offset (`RPShader.kt:322`) and the dispersion spread (`:332`) |
| `motionX/Y` | `frame.motionX/Y` (`Controller.kt:726-727`) | **no effect** — not a uniform of this program (§1.9) |
| `interactionVelocity*` | `pointerVelocityXDpPerSecond` (`Controller.kt:208-219`) | **no effect** — written, never read (verified by search) |

Derived motion, for completeness (`Controller.kt:731-760`): `target = clamp(((Δrelative/density)/Δt)/1800,
−1, 1)`, smoothed `m·0.62 + target·0.38`, zeroed after `Δt > 0.12 s`; consumed only by the height-field
program (`LFShaders.kt:139,157`).

### 10.3 The toggle track layer inside the body (`RPShader.kt:214-241`)

`sampleToggleCombinedBackdrop` runs for **every** sample (including all seven dispersion taps):

```
source = content.eval(sampleCoord)
if (toggleUseSolid > 0.5) source = toggleSolidColor
if (toggleBackdropEnabled < 0.5) return source
fraction = clamp(toggleFraction, 0, 1) ; press = clamp(togglePressProgress, 0, 1)
scaleX = mix(2/3, 0.75, press) ; scaleY = mix(0, 0.75, press)
travel = max(trackSize.x − SIZE.x − 2·toggleInset, 0)
centerOffsetX = (trackSize.x − SIZE.x)·0.5 − toggleInset − travel·fraction
trackCenter   = sampleCenter + (centerOffsetX·scaleX·layerScale.x, 0)
trackHalfSize = trackSize · (scaleX, scaleY) · layerScale · 0.5
if (trackHalfSize.x < 0.5 || trackHalfSize.y < 0.5) return source       // rest state: no track
trackRadius = (trackSize.y·0.5)·min(scaleX,scaleY)·min(layerScale)
d = roundedRectSdf(sampleCoord − trackCenter, trackHalfSize, trackRadius, n)
feather  = max(toggleBlurRadius · max(layerScale.x, layerScale.y), 1)
coverage = 1 − smoothstep(−feather, feather, d)
trackColor = mix(trackColorOff, trackColorOn, fraction)
alpha = coverage · trackColor.a
rgb   = mix(unpremultiply(source), trackColor.rgb, alpha)
outA  = mix(source.a, 1, alpha)
return (rgb·outA, outA)
```

Because `scaleY(0) = 0`, at rest the track half-height is `0 < 0.5` and the function returns the untouched
backdrop; the track only exists once `press > 0`.

### 10.4 Per-profile frame overrides (`Controller.kt:679-717`)

| profile | overrides |
|---|---|
| 1, 2 (toggle, slider) | `contentScale = (1,1)`; `blurRadiusPx := blurRadiusDp·density·(1−progress)`; `refractionHeightPx *= progress`; `refractionAmountPx *= progress`; `highlightAlpha := highlightAlpha·progress`; `innerShadowStrength *= progress`; `outerShadowAlpha *= progress`; `overlayColor = WHITE`, `overlayAlpha = 1−progress`; `surfaceColor = TRANSPARENT` |
| 3 (tab) | `blurRadiusPx := 0`; `highlightAlpha := highlightAlpha·progress`; `innerShadowStrength *= progress`; `outerShadowAlpha *= progress`; `overlayColor = glassSurfaceColor`, `overlayAlpha = a/255·(1−progress)`; `overlayBlackAlpha = 0.03·progress`; `surfaceColor = TRANSPARENT` |
| 0 (button) | none — the body keeps its full optics and the press is expressed through `layerScale`/`layerTranslation`, the highlight boost, and the press glow |

The overlay's premultiplied uniform is a SrcOver of black at `blackAlpha` over the colour at
`baseAlpha·(1−blackAlpha)`: `rgb = color·α(1−β)`, `a = α(1−β) + β` (`Renderer.kt:639-646`), which matches
premultiplied "black over colour".

---

## 11. Reproduction checklist

### 11.1 Minimum set to reproduce the look in a standalone Android view

1. **Density**: one `float density = resources.displayMetrics.density`; convert every dp value once, in
   the frame builder (§2.4). The shader takes px only.
2. **Layer**: `layerW = ceil(w + margin_l + margin_r)`, `layerH = ceil(h + margin_t + margin_b)`, with
   `margin = 3·blurPx + |refractionAmountPx| + highlightWidthPx + 2 + 3·outerShadowRadiusPx +
   |outerShadowOffsetYPx|` plus the directional `contentOffset` extension (§2.5). Draw the backdrop into
   that layer at `(insets.left − relativeX, insets.top − relativeY)`.
3. **Blur pre-pass**: 16 taps, `φ = π(3−√5)`, `r_i = 3√((i+0.5)/16)`, tap at `(r cos iφ, r sin iφ)·blurPx`,
   weight `∝ exp(−0.5(x²+y²))` normalised, clamped to `[0.5, size−0.5]`; skip below `0.5 px` (§6).
4. **Shape**: G2 control points from §3.1/§3.2, in **abs-centered** space; `g2Sdf` = three-cubic nearest
   point in the corner region, analytic rounded rect elsewhere; `coverage = 1 − smoothstep(−0.5, 0.5, sd)`
   (§3).
5. **Refraction**: `depth = max(−sd,0)`, `u = 1 − depth/H`, `disp = circleMap(u)·A`,
   `offset = unitGradient·disp`, with the gradient from the **analytic** rect using
   `min(1.5R, min(halfW,halfH))` (§3.5, §4).
6. **Sample**: `sampleCenter + (frag − shapeCenter + offset)·layerScale`, then contentScale about
   `sampleCenter`, then `+ contentOffset`; `shapeCenter = ORIGIN + halfSize`,
   `sampleCenter = shapeCenter + layerTranslation` (§2.3).
7. **Dispersion**: seven taps at `±1, ±2/3, ±1/3, 0` times `offset·layerScale·intensity`,
   `intensity = local.x·local.y/(halfW·halfH)`; channel weights `1/3.5, 1/7, 1/3` as in §5.3; alpha =
   mean of seven; then the Rec.709 saturation/contrast/brightness matrix (§5.4).
8. **Tint/surface**: hue-only tint blend at `tint.a·tintAlpha`, then a second `0.75·tint.a` straight mix,
   then premultiplied SrcOver with `surfaceColor` (§5.5).
9. **Highlight**: `±ceil(width)` band, `σ = width/2`, `erf`-difference integral, multiplied by the AA'd
   inside mask, times `max(|dot(gradient, light)|, falloff)`; ADD for styles 0/2, SrcOver for style 1
   (§7).
10. **Outer shadow**: `α·0.5·exp(−0.5·sd²/σ²)·smoothstep(−1,1,sd_unshifted)`, `σ = radius/3`, positive
    offset shifts **down**, drawn before the body (§8.1).
11. **Inner shadow**: `clip·smoothstep(−σ,σ,sd_shifted)·α`, `σ = 4 dp·density·progress`, offset shifts
    **down**, drawn after the body (§8.2).
12. **Order**: outer shadow → body → inner shadow → press glow (ADD) → interactive overlay → highlight
    (§9).
13. **Interaction**: two springs (300/0.5 for buttons, 1000/1.0 for toggle/slider/tab); `progress` gates
    the rim terms per profile; `layerScale`/`layerTranslation` carry the press transform and must be
    re-applied inside the sample equation (§10).

### 11.2 Ambiguous / self-contradicting points (resolve before trusting a port)

| # | issue | evidence |
|---|---|---|
| 1 | **`contentScale` magnification is a no-op.** `mapContentCoord` only maps when a component is `< 0.999`, so `(1.2, 1.0)` returns the coordinate unchanged and `(1.2, 0.5)` applies both. Magnification is silently ignored; only minification works. | `RPShader.kt:84-89` |
| 2 | **Dispersion direction flips per quadrant.** `intensity = local.x·local.y/(…)` is *signed*, so in the two quadrants where the product is negative, `dispersed` is inverted and the R/B sample order swaps. No `abs()` anywhere. | `RPShader.kt:331-339` |
| 3 | **The dispersion spread is not covered by the optical padding.** The furthest read is `refractedSampleCoord ± offset·layerScale·intensity`, i.e. up to `2·|A|·layerScale` px from centre, while `refractExtent` contributes only `|A|` px and ignores `layerScale`. At a pressed `layerScale = 1.083` with `A = −48 dp` the read can leave the padded layer. | `Renderer.kt:836-840` vs `RPShader.kt:332` |
| 4 | **`bodyRefractionAmount` is dead** for this model: not a uniform, not in the insets, yet set from the material and from `refractionBodyAmount` in JS. | `RPShader.kt:48-77`, `Renderer.kt:836-840`, `Controller.kt:635`, `GlassSurface.tsx:454` |
| 5 | **The stroke is multiplied by `edgeAA`, not clipped to the shape.** A true clip of the blurred stroke keeps full alpha to the boundary; multiplying by the 1 px coverage mask attenuates the outer half of the band. The comment claims "clips its blurred mask to the shape". | `RPShader.kt:405-417` |
| 6 | **G2 vs analytic branch boundary is a rectangle test, not the curve's tangent line**, so `sd` and its gradient can step across `q.x = c0.x`, `q.y = c9.y`. | `RPShader.kt:169` |
| 7 | **Zeroed control points** are emitted for `r ≤ 0.0001` and for exact `w == h && r ≥ min/2`; the shader's own early-out uses `|Δhalf| < 0.001`, so a near-square (say `w = 240, h = 240.0005`) takes the G2 branch with real points on Kotlin's side and the analytic branch on AGSL's — or the reverse. | `G2.kt:30` vs `RPShader.kt:162` |
| 8 | **`solveCubic` has no real-root selection**: when `h < 0` it returns `cbrt` of a negative (a real root by odd symmetry) — correct for `h ≥ 0` only. `solveQuartic` divides by `u` and by `g`, both unprotected. | `G2.kt:182-202` |
| 9 | **Highlight alpha can exceed 1** before the shader clamps: `highlightAlpha·(1 + pressAmount·0.4)` with `highlightAlpha` up to 1 gives 1.4; the shader clamps `alpha` but `parityHighlight.x` is also used raw as `styleGain`. | `Controller.kt:671`, `ExpSurface.kt:119`, `RPShader.kt:421-423` |
| 10 | **Two different default light angles**: controller `245°`, RN fallback `45°` when the material omits `highlightAngle`. The docs do not mention either. | `Controller.kt:325` vs `GlassSurface.tsx:462` |
| 11 | **Docs vs code: blur/colour pipeline.** The parity doc's current-path row says "Android `RenderEffect` blur … a ColorMatrix prep". For `REFERENCE_PARITY` there is no ColorMatrix anywhere — the prep is the 16-tap AGSL disc, and saturation runs in-shader after the seven samples. ColorMatrix saturation survives only in `buildBackdropPrepEffect`. | doc `liquid-glass-reference-parity.md:18` vs `Renderer.kt:502-518`, `:801-827` |
| 12 | **Docs vs code: highlight stroke width.** The doc's table says "Plain uses an even Plus stroke" without width; the code's band is `±ceil(widthPx)`, i.e. `2·ceil(widthPx)` total, and shipped materials use `0.5 dp`, so the band is `2·ceil(0.5·density)` px ≈ 2–4 px, not 0.5 dp. | doc `:20`, `RPShader.kt:410`, `liquidGlass.ts:90` |
| 13 | **Docs vs code: `.w` of the shadow uniforms** is documented nowhere and is always 0; the shaders ignore it. | `Renderer.kt:556,584` |
| 14 | **Radius semantics differ between the two shadows**: outer divides the radius by 3 for σ, inner does not (`σ = innerShadowParams.y`). Same word, different meaning. | `RPShader.kt:459` vs `:477` |
| 15 | **Outer-shadow offset sign is opposite to intuition**: the sample is shifted by `−offsetY`, so positive `.z` moves the shadow **down**. The inner shadow uses `local − (0, z)`, i.e. also down, but its `.y` (ring half-width) and `.z` (offset) are always set to the same number, so they cannot be tuned independently. | `RPShader.kt:456,476`, `Renderer.kt:582-584` |
| 16 | **`motion`, `noiseAlpha`, `specularStrength`, `fresnelStrength`, `interactionVelocity*` have no effect** in this model. The parity doc's "Motion" row describes springs and velocity tracking as if they reached the optics; only `pressAmount` and the pointer do. | §1.9, `Controller.kt:208-219`, doc `:22` |
| 17 | **`dispersion` is a switch, not a strength**: any value `> 0.5` produces the full seven-sample kernel; `0.51` and `1.0` are identical. The RN prop coerces to `[0,1]`, so in practice only `> 0.5` matters. | `RPShader.kt:330`, `Renderer.kt:469` |
| 18 | **`toggleBlurRadius` doubles as the backdrop blur radius** (`frame.blurRadiusPx`) and as the track feather, so changing the track's edge softness also changes the glass frost. | `Renderer.kt:459`, `RPShader.kt:234` |
| 19 | **`process` order of the G2 mapping is undocumented**: `CornerBuilder().points(tW, tH)` fills parameters named `(tH, tV)` in that order. Swapping them silently mirrors the corner for non-square shapes and is invisible on squares. | `G2.kt:33` vs `:114` |
| 20 | **`scaleY(0) = 0`** makes the toggle track vanish at rest by an accident of the `< 0.5` guard rather than by an explicit `press > 0` test; at `press = 0` with a non-zero `fraction` the track is simply absent. | `RPShader.kt:224,229` |

### 11.3 Other optics models, for disambiguation

Neither of these is the reference look; they share the uniform vocabulary and are easy to confuse.

**`HEIGHT_FIELD`** (`LFShaders.kt`, `Math.kt`): convex height field from the rounded-rect SDF
(`LFShaders.kt:105-112`), body warp `normalizedLocal·bodyAmount·(0.28 + 0.72·radial^0.72)` plus an edge
warp gated by a `smoothstep` entry/exit (`:141-156`), 3-tap dispersion along `normalize(displacement)`
(`:182-190`), tint mix (`:195-196`), specular `pow(n·h, mix(48,28,progress))` masked to corner arcs
(`:208-214`), fresnel `pow(1−n.z, 5)` (`:215-217`), inner band `exp(−((edgeDist−1.65·width)/(1.25·width))²)`
(`:218-220`), and a hash noise term (`:226-227`). Shape merging uses `smoothMin` with `mergeK`
(`Math.kt:52-56`, `Packer.kt:42-75`).

**`SDF_SCALE_LENS`** (`SdfShader.kt`): a *quantised* displacement map — `rawDisplacement` is clamped,
`floor(x·255 + 0.5)/255`-quantised and re-expanded (`SdfShader.kt:88-92`), so the lens has 8-bit stepping by
construction; the reference SDF is a hard-coded rounded box with constants `0.3`/`0.2`/`0.6`
(`:44-48`, independent of `GLASS_RADIUS`), colour controls are `(c−0.5)·contrast+0.5`, then `·brightness`,
then luma `0.2126/0.7152/0.0722` saturation (`:105-108`), plus an inset shadow
`α·exp(−depth/extent)·smoothstep(−0.15,0.8, y/halfY)` (`:110-113`).

---

## Appendix — where each number is uploaded

| stage | uniform writes | count |
|---|---|---|
| body | `Renderer.kt:429-496` | 21 scalars/vectors + 10 `g2Point` pairs |
| blur | `Renderer.kt:532-533` (per-consumer) or `Recorder.kt:271-272` (shared) | 2 |
| outer shadow | `Renderer.kt:550-557` | 3 (+ geometry 14) |
| inner shadow | `Renderer.kt:571-585` | 4 (+ geometry 14) |
| highlight | `Renderer.kt:599-610` | 7 (+ geometry 14) |
| press glow | `Renderer.kt:660-668` | 1 |
| interactive overlay | `Renderer.kt:638-646` | 1 (+ geometry 14) |

Geometry for the five light programs (origin, size, radius, `contentScale = (1,1)`, ten `g2Point`s) is
uploaded once per `(insets, w, h, radius)` tuple and cached per `RuntimeShader` (`Renderer.kt:711-731`).

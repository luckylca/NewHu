# Liquid Glass reference parity work

## Fixed reference versions

| Source | Commit | License observed in the checkout | Use in NewHu |
|---|---|---|---|
| `martin65536/liquid-glass-webgl` | `0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80` | AGPL-3.0 in `LICENSE` and package metadata; README/GitHub metadata conflict and say Apache-2.0 | Black-box visual and behavior reference; no source files copied |
| `Kyant0/AndroidLiquidGlass` | `65ab177e90e5c1d8c62e70cf7755841982da65f6` | Apache-2.0 | API/optics cross-check |
| `Kyant0/Shapes` | `ad83e4ad9ca6219cb0091fdc75d9b349865bf12b` (1.2.1) | Apache-2.0 | G2 corner solver adapted in `G2RoundedRectangle.kt`; license retained |

## Optical and rendering matrix

| Concern | Pinned WebGL reference | Previous NewHu renderer | Current reference path | Remaining verification |
|---|---|---|---|---|
| Outline | Three cubic G2 segments per corner; the shape mask and blurred stroke use the same path; refraction distance can use a separate SDF path | Circular rounded-rectangle SDF and `Path.addRoundRect` | Apache-attributed G2 path plus AGSL nearest-point distance to its three cubic segments; ordinary rectangular areas use the analytic rounded-rect SDF | Verify path and SDF alignment on every fixture shape; no parity claim yet |
| Refraction | `circleMap(x)=1-sqrt(1-x²)`; depth from the negative shape distance; the reference uses its rounded-rect gradient for direction; source coordinate is `screenCoord + amount*gradient` | Height-field bend plus secondary body distortion, or the unrelated SDF scale lens | Independent `referenceParity` AGSL branch; G2 distance controls depth, rounded-rect gradient controls direction, signed dp converts to physical px | Signed displacement and sample origin still require pixel calibration |
| Dispersion | Seven samples at `+1,+2/3,+1/3,0,-1/3,-2/3,-1`; channel-specific weighted accumulation and mean alpha | Three-channel RGB approximation | Seven backdrop reads, reference channel weights, then the reference saturation matrix | Confirm source color-space and premultiplied input behavior across fixture colors |
| Blur/color | The element path samples a Gaussian-disc backdrop blur (the renderer also has cached/preblur paths); the fixture disables Kawase blur; color controls follow the samples | Android `RenderEffect` blur and a ColorMatrix prep | Android backdrop blur effect followed by exact reference saturation/brightness/contrast matrix, then tint | Kernel/API differences remain; compare against same-device Chrome fixture |
| Tint/surface | Hue blend, then tint SrcOver at `0.75 * alpha`, then optional surface overlay | One native tint/color path | Separate Hue tint and surface-color uniforms in AGSL | Component palette mapping and output still need visual calibration |
| Highlight | Independent blurred stroke mask; Default uses Plus with `pow(abs(dot(gradient,light)),falloff)`, Ambient uses SrcOver with light/dark hemispheres, Plain uses an even Plus stroke | Highlight/Fresnel/specular combined into the body shader or Canvas rim | Separate RenderNode/RuntimeShader pass; rounded-rect gradient, analytic Gaussian integral over the centered stroke, and three selectable modes | Same-device capsule metrics are still far from pixel tolerance; test unequal radii and all styles |
| Shadows | Separate outer Gaussian shadow and clipped, offset inner-shadow mask | Simplified in-body edge darkening or SDF-scale approximation | Separate outer/inner RenderNode shader passes exist; they use analytic distance falloff and are not yet validated against all reference masks | Verify blend alpha, offsets, radius semantics, and shape clipping before using as a parity pass |
| Motion | Closed-form damped springs, 20-sample/100ms linear-regression velocity tracking, component-specific damping/stiffness and gesture mapping | Controller press spring and per-component Reanimated handlers | Native press spring retains a closed-form solver; switch/slider/tab movement still uses their current Reanimated state machines | Full press/drag/release parameter and velocity parity remains unimplemented |
| Composition | Body, rim, inner shadow and outer shadow composite independently | Existing provider/consumer RenderNode path | Same Android provider, consumer, `oneShotPassThrough` and `routeScene`; new renderer is selected through `GlassOpticsModel` | Verify no RenderNode loop, source-position drift, or page regression |

## Implementation boundary

`HEIGHT_FIELD` and `SDF_SCALE_LENS` remain available. `REFERENCE_PARITY` is a
separate native renderer selection; it uses the existing provider recording,
consumer bounds, route-scene sample origin, and ordinary React Native draw path.
The scroll coordinator and recorder are not replaced.

The WebGL shader source is not copied into NewHu. The G2 control-point solver is
adapted from Shapes under Apache-2.0 with attribution and a license copy. The
reference repository's AGPL/Apache metadata conflict is recorded in
`project/react-native-liquid-glass/THIRD_PARTY_NOTICES.md`.

## Status

The branch contains the native optical branch, component profile mapping, a
shared 1440×840 fixture background, and a comparison script that converts
embedded screenshot profiles to sRGB before computing metrics. The fixture is
available at `/dev/glass-reference-parity?preset=capsule|small|long|circle|rect|dialog`.

The 2026-10-16 `e828` Release also carries a UI-thread press/pointer bridge for
Button, GlassFab, SearchBar, Switch, and Slider, plus a native button press
glow and drag/return transform. Slider glass progress now remains active while
its value spring settles. This is only an interaction implementation slice;
it has not been compared frame-by-frame with the reference, and it does not
complete the component-specific Toggle, tab, dialog, or sheet behaviors.

The ARM64 `e828` Release (`e8287896…`) is installed on Xiaomi 23117RK66C
(`9ea3b4d2`). A corrected cold-start fixture matrix now compares six shapes at
native physical resolution with a passing outside-glass backdrop control. Glass
ROI MAE is 2.45–3.57/255 and SSIM is 0.897–0.947. Earlier tables with MAE near
8 are invalid because the outside-glass backdrop control differed from the
fixture by about 7/255 MAE, so those comparisons could not isolate the glass
renderer. Separately, later warm preset deep links sometimes changed the route
label while the Consumer showed only a translucent outline. The corrected cold
captures reject that missing-sample state, but still do not establish pixel
parity or an acceptance tolerance.
Details and captured artifacts are indexed in
[`liquid-glass-reference-parity-results.md`](../performance/liquid-glass-reference-parity-results.md).

The ThemeSet cold/warm/recent 3× trace series is complete. Native scroll offset
continues moving after release, but warm re-entry has substantially more
120Hz deadline misses. The first Home/Settings regressions also show slow
presentation during ADB-driven inertia; StorageManagement has one healthy
synthetic run. These results are not acceptance passes. The exact Release
measurements, capture paths, APK hash, trace loss checks and outstanding work
are recorded in
[`liquid-glass-reference-parity-results.md`](../performance/liquid-glass-reference-parity-results.md).

No true-finger Perfetto capture, repeated capture-variance study, component-wide
static fixture set, or fixed-time animation comparison has been completed. The
Home and Settings presentation issue still needs a traced fix and Release
retest. Do not call this implementation pixel-perfect or complete until those
measurements pass. The later `e828` interaction Release and its verified scope
are recorded in the performance results document.

## 2026-10-19 — Button press sampling coordinates

**Finding:** the external Reanimated button path could receive press progress
before its local pointer coordinates. `beginExternalButtonPress()` treated the
initial coordinate update as a drag. On the 1224×2912 Android 16 device this
was reproduced in the fixed-progress diagnostic fixture as an anisotropic
transform (`1.125×1.083×`) and about 20px horizontal translation for a
stationary button. That transform would make the sampled scene appear to zoom
and shift along with the glass.

**Fix:** the controller now holds the press at zero drag until the next frame,
captures the latest X/Y pair as the press baseline, and only then applies later
pointer movement. If the press ends before that frame, the baseline is captured
synchronously. Reset and detach cancel the pending frame. The shader's pinned
scene-coordinate sampling equation is unchanged.

**Verification:** on device `a4976c80` (2405CPX3DC, Android 16), the fixed
progress fixture changed from the diagnostic `1.125×1.083×`, `translationX ≈
20.44px` to uniform `1.083×1.083×` with zero translation at the settled press.
Screenshots from the fixed fixture and an ADB-held press on the actual design
system `GlassButton` show the lens growing around its center while the route
wallpaper and colored lines remain visible through the sampled glass. This is
synthetic input and visual inspection; fixed-timestamp upstream motion scoring
and a physical-finger check remain outstanding, so mark interaction parity
**PARTIAL**, not PASS.

The minified ARM64 Release was rebuilt and installed; the local APK and device
`base.apk` SHA-256 both equal
`18621940ba5a00162bea189e7276fcaebd3f9144a3cca799a0201aac6eb29372`.
`npm run check` passed (165 tests, zero lint errors; 13 existing warnings), the
Liquid Glass TypeScript build passed, and `git diff --check` passed. Raw captures
and diagnostic logs are ignored under
`.perf-runs/handover-20261019/button-press-audit/`.

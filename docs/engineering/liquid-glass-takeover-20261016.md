# Liquid Glass takeover — 2026-10-16

**Status: incomplete pixel/animation parity.** This work continues the
`work/liquid-glass-reference-parity` branch at `736f2b9`. Pinned WebGL
reference: `0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80`.

## Concrete source fixes

- Native geometry-only highlight, inner shadow, press glow and outer-shadow
  quads no longer shade the entire padded backdrop. Keep the original
  `GlassViewRenderer.opticalInsets` **sum**: switching it to the maximum
  of independent extents affected glass *interior* pixels.
- Added independently composited G2-clipped post-body overlays for
  Toggle/Slider idle white and Bottom Tab theme-aware idle dim/press dim.
  Toggle/Slider no longer collapse the *only* outer backdrop into the
  reference's scaled second track background; a faithful additional
  CombinedBackdrop layer is **still missing**.
- Tab indicator's refraction, inner shadow, outer shadow and rim highlight
  now depend on interaction progress.
- The WebGL reference treats chromatic aberration as a boolean switch
  (`> 0.5`); the native Shader no longer treats fractional values as
  scaled dispersion.
- `useGlassPressMotion` now uses the reference's 100ms, at-most-20-sample
  least-squares velocity fit. Module distributables rebuilt, three tests added.

## Evidence — carefully separated

The six-shape comparison after contracting the capture insets **regressed**:

| Shape | Validated previous MAE | Contracted insets MAE |
|---|---:|---:|
| Small | 2.653 | 3.061 |
| Long | 2.789 | 3.267 |
| Circle | 2.445 | 2.808 |
| Rectangle | 2.758 | 3.212 |
| Dialog | 3.572 | 4.132 |
| Wide capsule | 2.653 | 3.073 |

Control backdrop difference remained 0.046/255. Direct Android-to-Android
interior comparison changed by roughly 0.8/255. Therefore the insets
optimization was reverted, **not accepted**. The rebuilt ARM64 Release
restored small-capsule MAE to **2.653/255**, SSIM **0.94585**.
Five other shapes must still be remeasured in this restored build.
These results are not "pixel-perfect"; see
`docs/performance/liquid-glass-reference-parity-results.md` for the
original controlled matrix.

### Critical ADB capture bug

The initial interaction capture script passed URLs containing `&` through
`adb shell am start -d` without shell quoting. Device-side shell parsing
dropped the `highlight`, `profile`, and `progress` query parameters.
The screenshot header showed only `small / default / taps 0`, and
different purported interaction screenshots had **bit-identical glass
pixels**. These captures are **invalid evidence**.

The capture harness now shell-quotes the complete URI and checks its full
presence in the Activity Intent reported by `dumpsys`. Properly captured
Toggle and Slider states at progress 0 vs 1 differ by **56.39/255** mean
absolute RGB error across the glass ROI; Tab states by **14.20/255**.
Toggle idle is visibly white, becoming refractive at progress 1. These
measurements verify that state props reach rendering, **not** fixed-time
WebGL parity or actual touch motion.

Use
`bash scripts/visual/run-reference-parity-matrix.sh 9ea3b4d2 <output>`
for the static pinned six-shape comparison. To capture motion *states*, use
`scripts/visual/capture-reference-parity-android.py --profile toggle
--progress 0 ...` directly; the static comparison script disallows
mixing motion-state images with unmatched default WebGL references.

Raw ignored artifacts:
`.perf-runs/liquid-glass-reference-parity/takeover-20261016-static/`,
`takeover-restore-insets/`, and `takeover-interactive-quoted/`.

## Validation and remaining limitations

`npm run check`: **165/165 pass**, 0 lint errors, 13 pre-existing warnings.
Native library TypeScript build and Kotlin Release compile pass. An ARM64
**non-R8 Release** was built and installed on Xiaomi 23117RK66C
(`9ea3b4d2`); the restored-insets candidate APK SHA-256 is
`04d28acff4be2eb20200536b709d673eca1cbe0a0cadb9f4e7be380aede162a8`.
This is a diagnostic Release, **not a passing minified performance Release**.

Unresolved work: faithful combined Toggle/Slider and Tab backdrop composition;
complete G2 shape/blur/highlight parity; full production-component
fixtures; fixed-timestamp down/drag/release comparison; Home/Settings/ThemeSet
120Hz regressions; Question/Storage validation; and real-touch traces.
The ThemeSet miniature preview uses the separate `LocalGlassShader` path,
not the Reference-Parity renderer; it must not be used as a proxy for
production glass appearance.

Do not claim success for any item above until its visual and performance
evidence passes. No user data was cleared.

## 2026-10-16 — optical no-regression and current performance investigation

A speculative optimization changed `ReferenceBackdropBlurShader` to bypass
its 16 Gaussian-disc taps outside a bounded optical ROI. **Rejected and
reverted.** It changed the valid small-capsule MAE from 2.653 to 13.943/255,
and the Dialog MAE from 3.572 to 18.453/255; all six geometries regressed,
while the source-backdrop control remained at 0.046/255. Never describe the
bound as output preserving without a complete pixel-equivalence proof; nested
RenderEffect coordinate/clip behavior cannot be inferred from the source
Shader's local formula alone.

Rebuilt after undoing that change; the non-R8 ARM64 Release APK SHA-256 is
`87677e54f58a5886885e56eb779680bd45070604cfe277aa7f6e1166439a27b4`.
On Xiaomi `9ea3b4d2`, all six fixed-image captures again passed backdrop
readiness and returned the pinned MAE/SSIM results:
small 2.653/0.94585; long 2.789/0.93476; circle 2.445/0.94665;
rectangle 2.758/0.93069; Dialog 3.572/0.89696; wide capsule
2.653/0.93583. These are whole component ROI scores; the inner body
alone may show ~4–5/255 mean RGB error, so this is still **not pixel parity**.

The static six-shape script now includes a **no-regression gate** against the
measured baseline (MAE increase <= 0.20/255 and SSIM drop <= 0.004 by default).
The gate passed the restored captures and correctly failed the rejected ROI
blur captures. It does not assert strict pixel equality.

Performance experiments (all synthetic ADB scrolls; no physical finger):

- ThemeSet fixed mid-range inertia: three valid windows at p95 present
  intervals 8.60/8.57/8.60ms; deadline misses 38/0/0. Near but not reliably
  meeting the 120Hz 8.33ms target.
- Settings restored Release: three valid inertia windows with p95 present
  intervals 13.19/13.86/13.31ms; deadline misses 40/62/54. Still FAIL.
  Overall Activity 585 frames, 180 deadline misses, interval p95 14.07ms.
- Home restored Release: Activity 237 frames, 205 deadline misses, interval
  p95 73.55ms. However all three selected *post-release* windows lacked
  confirmed scroll inertia and must not be passed off as valid inertia A/B.
  Recover a valid stable scroll trajectory before attributing frame failures.

The native trace records 5,650 Glass Consumer draw calls for Settings and
4,777 for Home. A direct Perfetto counter query confirms
`referenceBlurRequestEnabled=1`, `referenceBlurSourceAvailable=1`, and
`referenceBlurCacheHit=1` on all these draws. Therefore the shared provider
pre-blur cache **already exists and is being reused**, with a 1440x3200
recording and common 2/8/16dp blur-radius support. Do not propose building
another redundant shared cache. The costs of compositing repeated Consumer
layers and RenderThread/GPU work need controlled isolation; CPU View callback
latencies alone do not identify the GPU bottleneck.

Raw artifacts, untracked:
`.perf-runs/liquid-glass-reference-parity/takeover-roi-blur-validated/`,
`takeover-restored-after-roi/`, `takeover-perf-base-theme-mid/`,
`takeover-perf-settings-restored/`, and
`takeover-perf-home-restored/`.

Remaining nonnegotiable gates: WebGL interactive component-specific
Toggle/Slider/Tab composition and fixed-time down/drag/release comparisons;
a minified Release with no Home/Settings/ThemeSet regression; and real-hand
touch checks. This checkpoint must not be marked as finished.

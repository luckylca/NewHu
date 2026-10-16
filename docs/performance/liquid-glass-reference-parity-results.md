# Liquid Glass reference parity: Release evidence

This report records the current candidate and its measured limits. It does not
claim pixel parity or a successful performance acceptance.

## Pinned sources and build

- WebGL reference: `martin65536/liquid-glass-webgl` at
  `0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80` (checkout license: AGPL-3.0;
  repository metadata conflicts with its README).
- Android API cross-check: `Kyant0/AndroidLiquidGlass` at
  `65ab177e90e5c1d8c62e70cf7755841982da65f6` (Apache-2.0).
- G2 control-point solver: `Kyant0/Shapes` at
  `ad83e4ad9ca6219cb0091fdc75d9b349865bf12b` (Apache-2.0).
- Current Release APK SHA-256: `e8287896908f0e9f3a7e8e0547811108f9b3773bfb3ab92bac6101558383401e`.
- Device: Xiaomi 23117RK66C, Android 16, 1440×3200, active display mode 120Hz,
  ADB serial `9ea3b4d2`.
- The local APK and installed base APK hashes matched on every recorded run.
  The reference parity path stays inside Android Views, AGSL, RenderEffect,
  RenderNode and the existing Provider/Consumer routeScene sampling path.

The WebGL shader is independently expressed in AGSL. The G2 solver is adapted
from the Apache-2.0 Shapes code with attribution. The licensing note remains in
`project/react-native-liquid-glass/THIRD_PARTY_NOTICES.md`.

## Static device comparison

The earlier `release-fixtures-v3` and `static-release-e828` score tables are
invalid because their outside-glass backdrop did not match the common source
image (control MAE was about 7/255), so those numbers cannot isolate shader
error. Separately, a later warm preset deep link sometimes changed the route
label while the backdrop Consumer showed only a translucent outline. The new
capture harness cold-starts each preset and rejects captures without an active
optical sample.

The corrected fixture uses the pinned WebGL commit, continuous G2 SDF, shared
background PNG, matching physical shape dimensions, and the ARM64 `e828` Release.
Each Android preset was force-stopped and cold-started independently, then
captured after 4.5 seconds. Both renderers were captured on `9ea3b4d2` at
1440×840 physical pixels. Embedded screenshot profiles were converted to sRGB;
no image rescaling or blur alignment was applied. The comparison script requires
an outside-glass backdrop ROI to have MAE ≤1.0; all six runs measured 0.0113.

| Shape | Glass MAE / 255 | PSNR | SSIM | Changed-region IoU | 1px changed-boundary F1 |
|---|---:|---:|---:|---:|---:|
| Small capsule | 2.653 | 34.30 dB | 0.94585 | 0.99870 | 0.91830 |
| Long capsule | 2.789 | 34.79 dB | 0.93476 | 0.99922 | 0.92406 |
| Circle | 2.445 | 34.71 dB | 0.94665 | 0.99711 | 0.86356 |
| Rounded rectangle | 2.758 | 34.79 dB | 0.93069 | 0.99629 | 0.86760 |
| Dialog | 3.572 | 32.11 dB | 0.89696 | 0.99731 | 0.85116 |
| Wide capsule | 2.653 | 34.88 dB | 0.93583 | 0.99565 | 0.85438 |

The changed-region mask marks pixels whose maximum channel difference from the
shared source background exceeds 2/255. Its IoU and boundary F1 describe where
the rendered glass changes the background; they are diagnostic geometry
measures, not pixel-error tolerances. The corrected glass residual is lower
than the invalid captures, but pixel/animation parity is still not accepted.
Small-capsule Android captures repeated three times were bit-identical in the
glass ROI and produced the same MAE/SSIM each time. This measures Android
capture repeatability only; WebGL capture variance is not yet measured. WebGL
images, Android images, overlays, heatmaps, effect masks, manifests and metrics
are under `.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix/`.
The manifest records the reference and Release APK hashes plus source SHA-256s.

## ThemeSet Release scroll windows

Nine Release traces cover three cold launches, three warm route re-entries and
three recent-task restarts. Each run includes a route screenshot, theme-switch
screenshots, input log, trace, native counters, thread-state samples, local and
installed APK hashes, and source-file hashes under
`.perf-runs/liquid-glass-reference-parity/final-release-v4/final-{cold,warm,recent}-{1,2,3}/`.

The original post-processor could select a stale Provider after route remount.
The summary was regenerated to select the active native `scrollTarget*.h.scrollY`
counter per gesture. Boundary swipes and swipes with no native offset movement
are excluded. A valid released-inertia window requires post-ACTION_UP offset
changes; it ends 20ms after the last recorded change. ADB input dispatch spacing
is reported separately from presented Activity frames. Input was synthetic ADB,
not a finger recording.

| Entry path | Valid inertia windows | Activity frames | Deadline-missed frames | Median window p95 interval | Worst window p95 | Worst interval |
|---|---:|---:|---:|---:|---:|---:|
| Cold launch | 12 | 1,247 | 105 | 9.55ms | 11.09ms | 16.14ms |
| Warm re-entry | 11 | 977 | 246 | 11.85ms | 14.88ms | 21.46ms |
| Recent-task restart | 12 | 1,180 | 176 | 9.91ms | 10.91ms | 14.51ms |

The main ThemeSet ScrollView reports a 1,706px native scroll range. Its offset
changes for about 0.89–0.90s after release in ordinary mid-list flings. This
rules out touch-not-delivered and boundary-stopped cases for those windows, but
the 120Hz deadline misses remain material, especially after warm re-entry. The
ThemeSet performance requirement is not passed.

Within the measured windows, Coordinator frame work and Consumer draw callbacks
were sub-millisecond. Provider `dispatchDraw` p95 was about 2.0ms in one cold
window and reached 5.9ms in a warm window. This points to the Provider draw
path and/or downstream RenderThread work as the next investigation target; it
does not establish GPU causality by itself.

All nine traces report zero Perfetto buffer overwrite, writer/sequence packet
loss, read-gap loss, ftrace CPU drops and CPU overruns. The device reports a
120Hz active mode in each run. `ftrace_setup_errors=47` is present in each trace,
so unavailable tracepoints are not treated as evidence of successful capture.

## Other-page Release checks

The first continuous-swipe run was not used for refresh-rate conclusions: its
ADB-generated ACTION_MOVE events arrived at about 20Hz and the display-update
cadence followed those input updates. The later short-swipe traces record
per-gesture uptime, native list offsets, post-release offset changes, and
Activity FrameTimeline separately.

| Page | Observed native scroll range | Post-release result | Status |
|---|---:|---|---|
| StorageManagement | 5,608px | Three offset windows lasted 858–931ms; 105–115 Activity frames; 0–2 deadline misses; window p95 interval 8.61–8.82ms | One synthetic run looks healthy |
| Home | 41,716px in the mid-range run | One fling continued 2.95s but produced 54 Activity frames with 54 deadline misses; p95 interval 57.78ms | Not passed |
| Settings | 1,443px | Three windows produced 94–119 frames over 2.32–3.00s; every frame was deadline-missed; p95 interval 27.42–28.98ms | Not passed |
| Question | — | Not run: no stable question identifier was recovered for a data-backed route | Unverified |

Home and Settings results suggest a serious presentation bottleneck in this
candidate. The trace shows RenderThread running for most of the Home inertia
window, while measured Coordinator and Consumer callback spans are short. The
available trace does not isolate a single GPU cause. These ADB results are not
physical-finger measurements, and repeat testing after the device has cooled is
still required before assigning the cause to the optical shader.

## Remaining acceptance work

- Repeat WebGL captures to measure reference-renderer variance, then establish
  an objective acceptance tolerance from paired runs.
- Add comparable fixtures and image sequences for Buttons, Toggle, Slider,
  Bottom Tabs, Dialog and Sheet. Current static fixtures test shapes, not those
  production components.
- Compare fixed-timestamp down, press, drag, release and spring frames for each
  interactive component. This motion parity is not yet measured.
- Capture true-finger Perfetto when a physical hand recording is available; ADB
  swipes remain explicitly synthetic.
- Resolve the Home and Settings presentation regression, then repeat Home,
  Settings, ThemeSet, Question and StorageManagement on the ARM64 Release.
- Verify Bottom Tab drag/switch, Dialog enter/exit, and question scrolling in a
  data-backed route.

Until these checks pass, this is a measured but incomplete reference-parity
implementation, not a pixel-level replica.

## 2026-10-16 interaction Release e828

An ARM64 Release containing the UI-thread press/pointer bridge, native button
press/drag spring, Toggle interaction progress, and Slider settle-aware press
progress was installed on `9ea3b4d2`. `npm run check` passed (TypeScript,
lint with 13 existing warnings, and 162 tests). `npm run android:release:arm64`
completed successfully. The local APK and the installed package's pulled
`base.apk` both hash to
`e8287896908f0e9f3a7e8e0547811108f9b3773bfb3ab92bac6101558383401e`.

The earlier six idle metrics in this section came from warm preset deep links
and are invalid because some captures had no active optical sample. Use the
corrected cold-start matrix in “Static device comparison” above. The interaction
Release does not yet have fixed-time animation parity evidence.

One actual Slider debug page interaction used ADB-generated touchscreen input
from inside the track (not the left system-gesture edge). The displayed
`Body displacement` value changed from `1.5 dp` to `1.1 dp`, then `3.4 dp`, and
remained `3.4 dp` after release; the Activity stayed in the app. Screenshots
are under `.perf-runs/liquid-glass-reference-parity/release-interaction-v3/glass-lens-slider-valid/`.
ADB command and screenshot latency was roughly 0.5–0.7s per capture, so these
images only confirm state changes. They are not fixed-timestamp motion samples,
frame-cadence evidence, or a physical-finger/Perfetto test. An earlier trial
started at the left edge and triggered system Back; it is excluded.

Key source hashes used for this build:

| Source | SHA-256 |
|---|---|
| `ReferenceParityGlassShader.kt` | `f8725a46b1a5c81316f0a7c47c49ae1ba50bbd416246dbb25ca2822309d8f7d3` |
| `GlassViewController.kt` | `018a00a4df87f1d4360fa95711a70a5c1ce523b9ae3dec91e25227f347549248` |
| `GlassViewRenderer.kt` | `29b827110223644f43bb6039546626738175605d844bdb75cbd8b2a63547f1f5` |
| `useGlassPressMotion.ts` | `2b95a485f1e57f41941b2cbbeec77369d9d17bfb9e8c40b206fb014ce4f3fb6c` |
| `Button.tsx` | `9100f10828c87aed3f9ebb38cd5b09ddc75cd3dcf706c9bf6d6a057cf2805dca` |
| `Switch.tsx` | `49af25e7b72a359338c168e67e3538f42c1c485b72689c382b9c0f812e57b0fb` |
| `Slider.tsx` | `5d208d2187aa02ab51c5ee982ebb9b4c3de97d229ce4ccf419618a1559ee5488` |

## 2026-10-16 ThemeSet lifecycle Release e828

After commit `9857c4c595270be8cadb428d56ee579b191d54e4`, the same ARM64 Release
was exercised three times each through force-stop/cold launch, in-process
warm re-entry, and recent-task removal/reopen. All nine runs preserve user data
and use `samplingSource=routeScene`. The display reports 1440×3200 at 120Hz.
Every run records source SHA-256s, local APK SHA-256, installed `base.apk`
SHA-256, launch/route screenshots, theme-switch screenshots, gestures, trace,
native counters, and thread/present analysis under
`.perf-runs/liquid-glass-reference-parity/e828-page-regression/final-{cold,warm,recent}-{1,2,3}/`.
All local and installed APK hashes matched
`e8287896908f0e9f3a7e8e0547811108f9b3773bfb3ab92bac6101558383401e`.

Four gestures per run had mid-list scroll movement continuing at least 500ms
after touch release and at least 30 Activity frames. The other three gestures
were boundary/return-to-top cases and are excluded. The main ScrollView range
was 1,706px; valid post-release offset motion lasted 885–900ms. ADB swipe move
dispatch intervals were logged separately from Activity presents. All nine
Perfetto traces returned no non-zero `error` or `data_loss` stats.

| Entry path | Valid windows | Activity frames | Deadline misses | Deadline-miss share | Median window p95 present interval | Worst window p95 | Median Provider `dispatchDraw` p95 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cold launch | 12 | 1,214 | 49 | 4.0% | 9.56ms | 10.01ms | 2.19ms |
| Warm re-entry | 12 | 1,093 | 198 | 18.1% | 12.04ms | 15.28ms | 3.59ms |
| Recent-task restart | 12 | 1,212 | 49 | 4.0% | 9.70ms | 9.96ms | 2.38ms |

This separates “scroll stopped” from “scroll moved without smooth presentation”:
all 36 valid windows have native offset changes and new Activity presents,
but every window's p95 present interval exceeds the 8.33ms 120Hz cadence.
Warm re-entry is materially worse. Coordinator and Consumer callbacks remain sub-millisecond in these
windows; Provider `dispatchDraw` is larger but still below one 8.33ms budget at
its median p95. In the same 0.9s windows, median scheduled `Running` time was
about 486–528ms for the Activity UI thread and 484–563ms for RenderThread. These
are scheduler running-state totals, not per-frame render durations, and the
trace does not isolate one GPU/root cause. The ThemeSet 120Hz performance gate
therefore remains failed despite eliminating the old no-offset/no-present
freeze signature in these runs.

### Other-page smoke checks on e828

Home and Settings were each exercised in three 7s ADB-swiped runs. The helper
reported FrameStats work p95 of 196ms for Home and 59ms for Settings, with 134
and 147 HWUI deadline misses respectively. However, the alternating gestures
can cross list boundaries, native scroll offsets were not recorded, and the
SurfaceFlinger tail sample was unavailable (`n/a`). These are slow-frame smoke
observations, not valid post-release scroll windows or a regression pass; their
artifacts are under
`.perf-runs/liquid-glass-reference-parity/e828-page-regression/{home,settings}/`.
Question and StorageManagement were not rerun on e828. Their earlier v8 results
remain historical evidence only.

No pixel or animation parity claim is made. Component-wide fixtures for every
production component, fixed-time motion comparisons, current-build
StorageManagement/Question validation, and physical-finger trace evidence are
still missing. The current e828 interaction changes have not passed the full
Home, Settings, Question, StorageManagement, Tab, Dialog, or Bottom Sheet
acceptance matrix.

## 2026-10-16 Release v8 revalidation

The current Release candidate was installed and measured on the same Xiaomi
23117RK66C (`9ea3b4d2`, Android 16, 1440×3200, 120Hz). The ARM64 APK at
`android/app/build/outputs/apk/release/app-release.apk` has SHA-256
`076bf8c7b0f639ab2ff7becd1512b40d6251ca65f8a3ed5e20cbf81af2ef6317`; the
installed `base.apk` has the identical hash. The app sources in this build
were later committed in `6591f7f` (the parent recorded by each run was
`a5322b1`, with the source-file hashes listed per run); `45c1f14` changes only
the post-touch analyzer timeout. The full traces and `source-hashes.txt` files
are retained under
`.perf-runs/liquid-glass-reference-parity/final-release-v8/` and are not part
of Git.

Key tested-source hashes (also recorded in every ThemeSet run's
`source-hashes.txt`):

| Source | SHA-256 |
|---|---|
| `ReferenceParityGlassShader.kt` | `8ad0201986273c5cfb459d6f9b22cd9573c71dc707283f6cc1ff3187864b1b9b` |
| `GlassViewRenderer.kt` | `12b258671560d4e2fd9fd673727fb86c04a601c8557920f36d8aabd4e64b96b9` |
| `GlassViewController.kt` | `7205f6d64767480714486d9ef169601aaad0181f22ecbc772daec658873f561c` |
| `G2RoundedRectangle.kt` | `33f0e7c1236919aceca1fd9c470fb745adcc250461c5ee2327070c00634503a9` |
| `themeSet.tsx` | `948d38b5fc42efe3dc217b1fc29385563b8f22dae9eee4b8b0af6f0a29490eae` |

### ThemeSet entry-path repetitions

Three cold launches, three warm re-entries and three recent-task restarts were
run. A valid window requires a changed native `scrollY` after touch release,
at least 500ms of post-release offset movement, and at least 30 Activity
frames. Edge and return-to-top gestures are excluded. Each run supplied four
mid-range valid windows (36 total); native offsets continued changing for
about 0.89–0.90s after release, with a 1,706px scroll range. ADB input is
synthetic; its dispatch cadence is separate from the Activity FrameTimeline.

| Entry path | Valid windows | Activity frames | Deadline-missed frames | Median window p95 present interval | Worst window p95 |
|---|---:|---:|---:|---:|---:|
| Cold launch | 12 | 1,214 | 49 | 9.64ms | 10.88ms |
| Warm re-entry | 12 | 1,150 | 153 | 12.56ms | 15.38ms |
| Recent-task restart | 12 | 1,203 | 65 | 9.66ms | 12.52ms |

The native offset proves that these were moving mid-list flings, not edge
stops. The Activity presented 3,567 frames in total, but the missed-deadline
counts and p95 intervals remain inconsistent with sustained 120Hz. Warm
re-entry is the weakest entry path. ThemeSet does not pass the performance
criterion.

### Rejected earlier static shape captures

Cold-mounted NewHu fixtures were captured separately for small capsule, long
capsule, circle, rounded rectangle, dialog and wide capsule. Each Android
screenshot was cropped at `(0,1180)` to 1440×840; the pinned browser screenshot
was 1440×840. Captures were compared in sRGB without resizing. The glass ROI
is the centered expected component bounds at device density 560dpi. The
overlay and absolute-error heatmap for each shape are in
`final-release-v8/compare-{small,long,circle,rect,dialog,capsule}/`.

| Shape | MAE / 255 | PSNR | SSIM | 1px edge F1 |
|---|---:|---:|---:|---:|
| Small capsule | 7.553 | 28.588dB | 0.73279 | 0.71805 |
| Long capsule | 7.680 | 28.547dB | 0.70982 | 0.55186 |
| Circle | 7.713 | 28.466dB | 0.72649 | 0.64192 |
| Rounded rectangle | 7.831 | 28.424dB | 0.70056 | 0.43609 |
| Dialog | 8.215 | 27.796dB | 0.67879 | 0.44297 |
| Wide capsule | 7.739 | 28.528dB | 0.70663 | 0.52382 |

These values are retained only as historical records. Their outside-glass
backdrop control did not match the shared source fixture (about 7/255 MAE), so
the interior and boundary residuals mix source-image mismatch with renderer
error. They are invalid for optical comparison and are superseded by the
controlled cold-start matrix in “Static device comparison” above. A separate
warm deep-link check also exposed a missing-sample state; the capture harness
now rejects captures without an active optical sample.

### Current Release page checks

The general page runner's original 280ms, full-height swipe drove Settings to
its edge during touch and was invalid for inertia comparison. Shorter/mid-range
gestures were then recorded. They remain ADB synthetic input, and a physical
finger Perfetto trace is not available.

| Page | Native range | Post-release result | Assessment |
|---|---:|---|---|
| StorageManagement | 5,608px | Three valid windows; 223–274 frames; p95 interval 8.69–8.74ms; one to 27 deadline misses | Near 120Hz in two windows; one window remains noisy |
| Settings | 1,443px | Three valid windows; 136–154 frames; offset movement 2.64–2.99s; p95 interval 20.63–21.17ms; 126–146 deadline misses | Fails; substantial presentation regression remains |
| Home | 40,876px maximum observed range | Short swipe had no post-release movement; faster gestures produced two valid windows with 15/44 frames and p95 interval 68.38/70.50ms, all deadline-missed | Fails; trace/counters show real offset movement, not a boundary-only stop |
| Question | — | No data-backed route ID was recovered. Release `run-as` is denied because the package is not debuggable; no user data was cleared. | Unverified |

Home and Settings do not meet the no-regression requirement. The traces show
the corresponding Activity frames and native offsets, but do not isolate the
GPU as the sole cause. The app-level analyzer pass `npm run check` completed
before this harness-only commit; no source tests were changed afterward.

### Acceptance status

The current code contains the independent AGSL Reference-Parity path and the
initial Toggle/Slider optical progress mapping, while retaining the native
Provider/Consumer, RenderNode and `routeScene` source path. This is a partial
implementation. Button and tab velocity-driven shape transforms, full
component-specific interactions, fixed-timestamp per-component animation
comparisons, true-finger traces, Question scrolling, and passing Home and
Settings regression checks remain outstanding. The data above is evidence of
current behavior, not acceptance of pixel or interaction parity.

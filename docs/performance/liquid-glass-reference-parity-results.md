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
- Release APK SHA-256: `9a26b8017c044b22f34d7f0849ee8b396c625aba548591c1ad7887d35369ce3a`.
- Device: Xiaomi 23117RK66C, Android 16, 1440×3200, active display mode 120Hz,
  ADB serial `9ea3b4d2`.
- The local APK and installed base APK hashes matched on every recorded run.
  The reference parity path stays inside Android Views, AGSL, RenderEffect,
  RenderNode and the existing Provider/Consumer routeScene sampling path.

The WebGL shader is independently expressed in AGSL. The G2 solver is adapted
from the Apache-2.0 Shapes code with attribution. The licensing note remains in
`project/react-native-liquid-glass/THIRD_PARTY_NOTICES.md`.

## Static device comparison

The temporary WebGL fixture used the pinned renderer, enabled its continuous
SDF path, and supplied the same material token, fixture background and physical
shape dimensions as the NewHu Release fixture. Captures were aligned at 1440×840
physical pixels, converted from embedded profiles to sRGB, and compared without
resizing or blur-based alignment. Only the glass ROI is scored. The browser and
Android screenshots were made on the same device; page chrome is excluded.

| Shape | MAE / 255 | SSIM | 1px edge F1 |
|---|---:|---:|---:|
| Small capsule | 8.522 | 0.6197 | 0.8241 |
| Long capsule | 8.437 | 0.5991 | 0.7845 |
| Circle | 8.233 | 0.6097 | 0.8084 |
| Rounded rectangle | 8.179 | 0.5891 | 0.7703 |
| Dialog | 8.700 | 0.5898 | 0.7638 |
| Wide capsule | 8.148 | 0.5942 | 0.7785 |

These are single capture pairs, not repeated variance measurements, and they are
well short of pixel-level parity. The difference heatmaps show residuals inside
the body as well as at the edge. Current comparison images and metrics are in
`.perf-runs/liquid-glass-reference-parity/release-fixtures-v3/compare-device-g2-{shape}/`.
No acceptance tolerance has been selected from these results.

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

- Repeat reference and Android static captures to measure per-renderer capture
  variance, then establish an objective tolerance.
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

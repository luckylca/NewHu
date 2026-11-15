# Liquid Glass Next — harness guide (audited 2026-11-15, READ-ONLY pass)

How to reproduce (a) the static six-shape WebGL comparison and (b) a page frame-timeline
measurement with the scripts that exist **in this tree right now**, plus the exact
preconditions each script silently assumes. Every claim carries `path:line`.

Nothing in this guide was executed against the device; the audit is static reading plus
`--help` on the two Python entry points and `test -e` on every hardcoded path.

---

## 0. Tree and device state at audit time (this is what makes runs fail today)

| Fact | Value | Citation |
|---|---|---|
| Branch / HEAD | `work/liquid-glass-reference-parity` @ `4a56746` | `docs/engineering/liquid-glass-next/baseline.md:10-11`; `git branch -vv` this session |
| Harness scripts modified but **uncommitted** | `run-page-frame-timeline.sh`, `capture-reference-parity-android.py`, `run-reference-parity-matrix.sh` (+56 lines, all three additions are guard gates) | `git diff --stat` this session; gates at `scripts/performance/run-page-frame-timeline.sh:107-130`, `scripts/visual/capture-reference-parity-android.py:106-118`, `scripts/visual/run-reference-parity-matrix.sh:29-45` |
| Local Release APK | `android/app/build/outputs/apk/release/app-release.apk`, SHA-256 `18621940ba5a00162bea189e7276fcaebd3f9144a3cca799a0201aac6eb29372` | verified `shasum -a 256` this session; `baseline.md:47` |
| Installed `base.apk` | SHA-256 `8a57504a5730a4b6d71a81ed82b17039e921ff7f986f9fe255a11deea42c50a3` → **MISMATCH** | `baseline.md:48` |
| Display override | 1224 × 2912 @ 520 dpi (physical 1440 × 3200 @ 560 dpi) | `baseline.md:32-36` |
| `.perf-runs/` | git-ignored ⇒ absent from a clean clone | `.gitignore:52` |
| `docs/performance/runs/` | git-ignored and currently absent | `.gitignore:53`; `test -e docs/performance/runs` → missing |
| `/android` | git-ignored ⇒ the release APK path does not exist in a clean clone | `.gitignore:46` |

Consequences, up front:

1. Both APK-hash gates refuse **right now** (`run-page-frame-timeline.sh:79-82` exit 3,
   `capture-reference-parity-android.py:101-104` `SystemExit`).
2. The capture script hard-fails on the current override resolution because it demands a
   1440 × 3200 screencap (`capture-reference-parity-android.py:159-160`).
3. The pinned WebGL reference PNGs the matrix compares against live **only** under
   `.perf-runs/` (`run-reference-parity-matrix.sh:25`, `.gitignore:52`) and no script in the
   tree regenerates them.

---

## 1. Script inventory

`installs APK` is `no` for every row: no file under `scripts/performance/` or `scripts/visual/`
contains an `adb install` (`grep -rn install` returns nothing). All runs assume a
pre-built, pre-installed Release APK; several verify that assumption by SHA.

| Script | Purpose | Env / flags (default) | Device | Installs APK | Writes | Depends on missing paths |
|---|---|---|---|---|---|---|
| `scripts/performance/run-page-frame-timeline.sh` | Cold deep-link one route, record a Perfetto FrameTimeline trace, drive synthetic scroll/inertia/taps, run the analyzer + glass-counter summary | positional `PAGE OUTPUT_DIR` (`:5-6`); `ADB` (`$HOME/Library/Android/sdk/platform-tools/adb`, `:7`); `TRACE_PROCESSOR` (`$HOME/.local/share/perfetto/prebuilts/trace_processor_shell-d29864d1ba3b3685`, `:8`); `DEVICE_ID` (`9ea3b4d2`, `:9`); `APP_ID` (`com.anonymous.NewHu`, `:10`); `BENCHMARK_QUERY` (empty, `:11`); `SWIPE_MS` (10000, `:12`); `FLING_MS` (280, `:13`); `FLING_FROM_Y` (2700, `:14`); `FLING_TO_Y` (650, `:15`); `INTERACTION_MODE` (`scroll`, `:16`; also `idle`/`inertia`/`animation-toggle`); `TRACE_DURATION_MS` (24000, 10000 for `animationSettings`+`animation-toggle`, `:17-24`); `POST_TOUCH_WAIT_MS` (3000, `:156`); `TRACE_CONFIG_PATH` (`configs/android-route-frametimeline.pbtxt`, `:136`); `RELEASE_APK_PATH` (`android/app/build/outputs/apk/release/app-release.apk`, `:69`) | yes | no | everything into `OUT_DIR`: `environment.txt` (`:67-68`), `source-hashes.txt` (`:92-98`), `source-worktree-status.txt` (`:91`), `ready.png`/`after.png` (`:131-132`,`:205-206`), `gfxinfo*.txt`, `framestats.txt`, SurfaceFlinger latency (`:207-209`), `trace-config.pbtxt` (`:137-145`), `frame-timeline.pftrace` (`:215`), `trace-analysis-summary.json` + `actual-frame-timeline.csv` etc. (via analyzer, `:216`), inertia only: `liquid-glass-counters.csv` (`:219`), `post-touch-summary.json` (`:220`), `glass-cache-summary.json` (`:221`) | refuses if APK/`app-release.apk` or `configs/*.pbtxt` missing (`:69`,`:88`,`:136`) |
| `scripts/performance/run-theme-release-repeat.py` | ThemeSet lifecycle A/B: cold / warm / recent-task, 7 gestures, HyperOS↔LiquidGlass switch and restore, 90 s trace, counters + post-touch analysis | positional `{cold\|warm\|recent} REPEAT_INDEX` (`:252-253`); `NEWHU_PERF_OUTPUT` (`.perf-runs/themeSet-native`, `:7`); `DEVICE_ID` (`9ea3b4d2`, `:8`); `ADB` (`adb`, `:10`); `TRACE_PROCESSOR` (`~/.local/share/perfetto/prebuilts/trace_processor_shell-d29864d1ba3b3685`, `:11`); `APP` hardcoded `com.anonymous.NewHu` (`:9`) | yes | no | `OUT/final-{scenario}-{repeat}/`: `source-hashes.txt`, `apk-hashes.txt`, `apk-hash-match.txt`, `environment.txt`, `trace-config.pbtxt`, `frame-timeline.pftrace`, `liquid-glass-counters.csv`, `liquid-glass-counter-summary.csv`, `post-touch-summary.json`, `ui-*.xml`, screenshots (`:228-319`) | default `BASE` `.perf-runs/themeSet-native` does not exist yet (created at `:256`); 28 files in `SOURCES` (`:12-41`) all exist |
| `scripts/performance/benchmark-android-glass.sh` | Scene matrix A/A-wallpaper/B…H over `newhu://dev/performance-benchmark`, ADB or route-auto motion, gfxinfo + SF latency per run, then `analyze-android-glass.py` | `ADB` (`adb`, `:5`); `APP_ID` (`com.anonymous.NewHu`, `:6`); `RUNS` (3, `:7`); `BUILD_LABEL` (`release`, `:8`); `SCENES` (`A A-wallpaper B C D E F G H`, `:9`); `OUT_DIR` (`docs/performance/runs/<stamp>-release`, `:11`); `WIDTH` (1224, `:12`); `HEIGHT` (2912, `:13`); `INPUT_BACKEND` (`adb`, `:14`); `WARMUP_SECONDS` (3, `:15`); `OVERLAY` (0, `:16`) | yes (implicit single device, no `-s`) | no | `OUT_DIR/`: `manifest.csv`, `device-*.txt`, `dumpsys-*.txt`, `scene-<s>/run-<n>/{run.txt,gfxinfo.txt,framestats.txt,logcat.txt,surfaceflinger-latency.txt,surfaceflinger-layer.txt}` (`:86-145`), `summary.csv`/`summary.md` (`analyze-android-glass.py:221-254`) | `docs/performance/runs/` absent (created at `:18`); route `dev/performance-benchmark` exists (`app/dev/performance-benchmark.tsx`) |
| `scripts/performance/benchmark-local-glass-android.sh` | `newhu://dev/local-glass-benchmark` scene matrix, waits for a `[LOCAL_GLASS_BENCHMARK_READY]` logcat marker, screencap per display id, then same analyzer | `ADB` (`adb`, `:5`); `APP_ID`; `RUNS` (3, `:7`); `SCENES` (`normal card waterfall comments child`, `:8`); `BUILD_LABEL` (`release`); `COUNT` (40, `:10`); `WARMUP_SECONDS` (3); `DURATION_SECONDS` (12); `START_DELAY_MS` (1800, `:13`); `TELEMETRY` (0); `HARDWARE_LAYER` (0); `THEME` (`liquidGlass`); `RENDERER` (`legacy`); `GLASS_ENGINE` (`legacy`); `DISPLAY_ID` (`4630947108695800451`, `:19`); `OUT_DIR` (`docs/performance/runs/<stamp>-local-glass-release`, `:21`) | yes | no | `OUT_DIR/manifest.csv` + `scene-<s>/run-<n>/` incl. `screenshot.png`, `window.xml`, `ready.txt` (`:34-82`), analyzer output | needs `rg` on PATH (`:46`,`:81`); `DISPLAY_ID` is a frozen device-specific id (`:19`) — unchecked for 9ea3b4d2; marker producer exists (`app/dev/local-glass-benchmark.tsx:124`) |
| `scripts/performance/benchmark-page-android.sh` | Per-page N-run ADB-swipe benchmark, gfxinfo/framestats/logcat + SF latency, then analyzer | positional `PAGE` (`:7`, whitelist `:15-31`); `ADB` (SDK path, `:5`); `APP_ID`; `RUNS` (5, `:8`); `DURATION_MS` (12000, `:9`); `SWIPE_MS` (600, `:10`); `BENCHMARK_QUERY` (empty, `:11`); `OUT_DIR` (`docs/performance/runs/<stamp>-page-<page>`, `:12`); `WARMUP_SECONDS` (8, `:13`); `DEVICE_ID` (auto-pick if exactly one device, `:38-48`) | yes | no | `OUT_DIR/`: `device-size.txt`, `device-density.txt`, `peak-refresh-rate.txt`, `dumpsys-display.txt`, `package-info.txt`, `environment.txt` (`:62-68`), `manifest.csv` (`:69`), `scene-<page>/run-<n>/{launch.txt,ready.png,gfxinfo-reset.txt,gfxinfo.txt,framestats.txt,logcat.txt,surfaceflinger-latency.txt,run.txt}`, `summary.csv`, `summary.md` | `question`/`people` abort without `BENCHMARK_QUERY` (`:33-36`) |
| `scripts/performance/benchmark-settings-isolation-android.sh` | Settings A–F isolation cases through `newhu://settings?settingsBenchCase=…`, optional Perfetto trace, then analyzer | `ADB`; `APP_ID`; **`DEVICE_ID` (`a4976c80`, `:7` — old device)**; `RUNS` (5, `:8`); `CASES` (`A B C D E F`, `:9`); `OUT_DIR` (`docs/performance/runs/<date>-settings-isolation-release`, `:10`); `READY_TIMEOUT_SECONDS` (35, `:11`); `DURATION_MS` (12000, `:12`); `PERFETTO` (0, `:13`); `TRACE_CASE` (`A`, `:14`); `TRACE_RUN` (1, `:15`) | yes | no | `OUT_DIR/…/run-*/{launch.txt,ready.txt,perfetto-*.txt,settings-scroll.perfetto-trace,gfxinfo.txt,framestats.txt,logcat.txt,surfaceflinger-latency.txt,run.txt}` (`:36-93`), analyzer output | **blocked**: `[SETTINGS_ISOLATION_READY/_START/_DONE]` markers exist only inside this script (`:39`,`:47`,`:65`,`:74`), no app producer → `exit 1` at `:43` |
| `scripts/performance/analyze-android-glass.py` | Parses per-run `gfxinfo.txt`/`framestats.txt`/`surfaceflinger-latency.txt`/`logcat.txt`, emits `summary.csv` + `summary.md`; never divides cumulative frames by wall time (`:2`,`:229`) | positional `RUN_DIR` (`:11`); no flags | no | no | `RUN_DIR/summary.csv` (`:221-224`), `RUN_DIR/summary.md` (`:254`) | requires `manifest.csv` (`:92`) and `scene-<s>/run-<r>/{gfxinfo,logcat,framestats,surfaceflinger-latency}.txt` (`:95-99`) — unhandled `FileNotFoundError` if a run is partial |
| `scripts/performance/summarize-glass-cache.py` | Summarizes `NewHuGlass.referenceBlur*` counters: request/hit/source shares + radius/width/height histograms | positional `counter_csv`; `--output` (required, `:56`) | no | no | `--output` JSON (`:61-62`) | needs CSV columns `name,ts,value` (`:18-25`) as produced by `perfetto -Q` |
| `scripts/performance/finalize-page-benchmark.mjs` | Rewrites a `summary.md` into a per-page report card, extracting actual scroll distance from `ready.txt` | positional `<output-directory> <page>` (`:4-9`) | no | no | overwrites `OUT/summary.md` (`:55`), writes `OUT/glass-analysis.md` (`:54`) | **stale contract**: reads `scene-<page>/run-*/ready.txt` (`:25`) and `actualDistanceDp=` (`:27`) that `benchmark-page-android.sh` never writes (it writes `ready.png`, `:85`); reads `requested_scroll_distance_dp=` (`:38`) while the shell writes `requested_duration_ms=`/`swipe_duration_ms=` (`:67-68`) |
| `scripts/performance/assert-route-ready.py` | Native UI-tree gate: the requested route must really be visible | `--serial` (required, `:43`); `--page` (required, `:44`; only `home`/`settings`/`themeSet` have markers, `:26-38`); `--adb` (`adb`, `:45`); `--output` (required, `:46`) | yes | no | `--output` JSON (`:70-71`) + `/sdcard/newhu-performance-route.xml` on device (`:51`) | returns `no-native-route-marker-defined` for any other page (`:38`), so callers must treat it as "not verified", not "failed" |
| `scripts/performance/configs/android-route-frametimeline.pbtxt` | The one Perfetto config: 64 MiB `RING_BUFFER` (`:1`), `duration_ms: 22000` (`:2`, rewritten by callers), ftrace `sched_switch`/`sched_wakeup`/`cpu_frequency`/`cpu_idle` (`:10-13`), atrace `gfx view input app wm am freq` for `com.anonymous.NewHu` (`:14-21`), `android.surfaceflinger.frametimeline` (`:25`), `android.surfaceflinger.layers` (`:26`), `track_event` (`:27`) | — | — | — | copied/rewritten to `OUT_DIR/trace-config.pbtxt` (`run-page-frame-timeline.sh:137-145`) | no `linux.sys_stats`, no `android.power`, no `ftrace` `binder`/`dma_fence`; `ftrace_setup_errors` is expected (`docs/performance/liquid-glass-reference-parity-results.md:100-102`) |
| `scripts/visual/capture-reference-parity-android.py` | Cold-start each preset, verify Intent, gate on backdrop control + optical sample, write 1440×840 crop + full screenshot + manifest | `--serial` (required, `:56`); `--output-dir` (required, `:57`); `--preset` (all six, `:58`); `--profile` (none, `:59`); `--progress` (0.0, `:60`); `--highlight` (`default`, `:61`); `--package` (`com.anonymous.NewHu`, `:62`); `--activity` (`com.anonymous.NewHu/.MainActivity`, `:63`); `--settle-seconds` (4.5, `:64`); `--ready-timeout-seconds` (12.0, `:65`); `--max-backdrop-mae` (1.0, `:66`); `--source-backdrop` (`assets/images/liquid-glass-reference-fixture.png`, `:67-71`); `--min-core-changed-share` (0.4, `:72-77`) | yes | no | `OUT/android-<preset>.png` (1440×840 crop), `OUT/android-<preset>-full.png` (1440×3200), `OUT/android-capture-manifest.json` (`:149-150`,`:232-234`) | APK path hardcoded (`:92`); `adb` resolved from `PATH` (`:84-85`) |
| `scripts/visual/run-reference-parity-matrix.sh` | Six-shape static comparison wrapper: eye-mode handling → capture → per-shape `compare-reference.py` → no-regression gate | positional `<adb-serial> <output-directory> [capture options]` (`:7-13`); rejects `--profile/--progress/--highlight` (`:16-23`); `GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE` (`0`, `:34`); `MAX_MAE_REGRESSION` (0.20, `:84`); `MAX_SSIM_DROP` (0.004, `:85`) | yes | no | `DEST/android-*.png` + `DEST/android-capture-manifest.json` (via capture), `DEST/compare-<shape>/{reference-aligned.png,android-aligned.png,overlay.png,difference-heatmap.png,reference-effect-mask.png,android-effect-mask.png,effect-mask-overlay.png,metrics.json}` (`compare-reference.py:214-266`) | needs `DEST`'s sibling `BASE` webgl PNGs at `:25` (ignored, untracked) |
| `scripts/visual/compare-reference.py` | Aligned ROI comparison, no resizing; MAE/PSNR/SSIM/edge-F1/histogram + effect masks | `--reference`,`--android` (required, `:171-172`); `--reference-rect`,`--android-rect` (`:173-174`); `--glass-roi` (`:175`); `--backdrop-roi` (`:176`); `--source-backdrop` (`:177-181`); `--mask-delta-threshold` (2, `:182-187`); `--require-backdrop-match` (`:188-192`); `--max-backdrop-mae` (1.0, `:193-198`); `--output-dir` (required, `:199`) | no | no | `--output-dir` artefacts + `metrics.json` (`:214-266`) | hard-fails if crops differ in size (`:206-207`) |
| `scripts/visual/check-reference-interaction.py` | Liveness gate only: two time-frozen states must differ inside the glass ROI and not outside | `--idle`,`--pressed` (required, `:19-20`); `--glass-roi` (`524,329,392,182`, `:21`); `--backdrop-roi` (`0,0,120,100`, `:22`); `--min-glass-mae` (0.4, `:23`); `--min-changed-share` (0.015, `:24`); `--max-backdrop-mae` (1.0, `:25`); `--output` (none, `:26`) | no | no | `--output` JSON (`:59-61`) | ROI is **crop-space** (`:34-38`); inputs must be the 1440×840 `android-<preset>.png` crops, not full screenshots |
| `scripts/visual/generate-reference-background.py` | Regenerates the shared 1440×840 fixture backdrop | none (constants `SCALE=3.5`, `1440×840`, `:6-8`) | no | no | **overwrites tracked** `assets/images/liquid-glass-reference-fixture.png` (`:8`,`:37-38`) — do not run during a read-only audit | macOS-only font paths (`:27-32`); output pixels are font-dependent |

`scripts/visual/fixtures/` exists and is **empty** (0 files) — see §6.

---

## 2. Dead or blocked paths (each verified with `test -e` / `ls`)

| # | Hardcoded reference | Where | Verified status |
|---|---|---|---|
| 1 | `DEVICE_ID=a4976c80` (previous CPH device) | `scripts/performance/benchmark-settings-isolation-android.sh:7` | wrong device; docs use `a4976c80` only as a historical 2405CPX3DC (`docs/engineering/liquid-glass-reference-parity.md:96-98`) |
| 2 | `[SETTINGS_ISOLATION_READY]`, `[SETTINGS_ISOLATION_START]`, `[SETTINGS_ISOLATION_DONE]` | producer absent; consumer at `benchmark-settings-isolation-android.sh:39,65,74` | **blocked** — the whole script reaches `exit 1` after `READY_TIMEOUT_SECONDS` (`:41-44`); the only `settingsBenchCase` consumer is `app/_layout.tsx:76-78` → `src/components/background/AppBackground.tsx:22` |
| 3 | `a4976c80`-era "ready" contract in `finalize-page-benchmark.mjs` (`ready.txt`, `actualDistanceDp=`, `requested_scroll_distance_dp=`) | `finalize-page-benchmark.mjs:25-38` | **blocked** — no writer: `benchmark-page-android.sh:84-86` writes `ready.png` only; `environment.txt` uses `requested_duration_ms`/`swipe_duration_ms` (`:67-68`). The JS driver that would emit `actualDistanceDp` (`project/react-native-hyper-ui/src/components/pages/PageBenchmarkContext.tsx:49`) is **never mounted** — `PageBenchmarkProvider`/`usePageBenchmarkList` have no consumer outside that file (`grep` over `app/ src/ project/react-native-hyper-ui/src tests/`) |
| 4 | `BASE=$ROOT/.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix` with `webgl-<shape>.png` | `scripts/visual/run-reference-parity-matrix.sh:25,61` | present on this machine, **untracked**: `git ls-files | grep -c webgl` = 0, `.gitignore:52`. Missing on any clean clone ⇒ `compare-reference.py` raises on the first shape |
| 5 | `.perf-runs/themeSet-native` (default output root) | `scripts/performance/run-theme-release-repeat.py:7` | absent (`test -e` → missing); created on demand at `:256`, so not fatal |
| 6 | `docs/performance/runs/` | defaults at `benchmark-android-glass.sh:11`, `benchmark-local-glass-android.sh:21`, `benchmark-page-android.sh:12`, `benchmark-settings-isolation-android.sh:10` | absent (`.gitignore:53`); created by `mkdir -p` (`:18`/`:23`/`:50`/`:18`) |
| 7 | `android/app/build/outputs/apk/release/app-release.apk` | `run-page-frame-timeline.sh:69`, `capture-reference-parity-android.py:92`, `run-theme-release-repeat.py:257` | exists locally (SHA `18621940…`); `/android` is ignored (`.gitignore:46`) ⇒ absent on a clean clone, and all three gates then refuse |
| 8 | `DISPLAY_ID=4630947108695800451` | `benchmark-local-glass-android.sh:19` | frozen physical display id; no repo evidence it is valid for `9ea3b4d2` (baseline records only `active modeId 2`, `baseline.md:35`) |
| 9 | `scripts/visual/fixtures/` | referenced by the audit brief, not by any script | empty directory (`ls -A` → 0 entries) |
| 10 | WebGL reference **regeneration** | `webgl-*.png` provenance: `.perf-runs/.../webgl-capture-manifest.json` (`referenceCommit` `0b90f9fc…`, "Android Chrome WebGL canvas PNG readback through CDP") | **no script** in `scripts/` performs CDP capture (`find scripts -name '*webgl*' -o -name '*cdp*'` → nothing); only the fixture sources are tracked: `project/react-native-liquid-glass/reference/liquid-glass.js`, `…js.fixture.html`, `…/README.md` |
| 11 | Interaction-state comparison via the matrix wrapper | `run-reference-parity-matrix.sh:16-23` | intentionally blocked ("interaction/highlight overrides need matching WebGL reference images"); no `webgl-<preset>-<profile>-<progress>.png` exists in `BASE` |
| 12 | Old experiment directories cited in docs | `docs/engineering/liquid-glass-performance-takeover-20261016.md:36,72-74,144-148`; `docs/performance/liquid-glass-reference-parity-results.md:251,290-295` | **all present** on this machine under `.perf-runs/liquid-glass-reference-parity/` (`takeover-geometry-cache-visual`, `takeover-20261016-static`, `takeover-roi-blur-validated`, `final-release-v8`, `e828-page-regression`, `final-release-v4`, `release-fixtures-v3`, …). Nothing points at an already-deleted `.perf-runs` subtree — the risk is the opposite: the whole tree is ignored (`.gitignore:52`) and disappears on a clone |

Answering the brief's specific questions:

* **Does `capture-reference-parity-android.py` accept a device serial and an APK/report path?**
  Serial: yes, `--serial` is **required** and `argparse` is the only device selector
  (`:56`, `--serial … no implicit device selection`). APK path: **no** — it is hardcoded to
  `android/app/build/outputs/apk/release/app-release.apk` (`:92`). Report path: only
  `--output-dir` (`:57`); the manifest filename is fixed at `:232` and per-preset file names are
  fixed at `:149-150`.
* **What does `run-reference-parity-matrix.sh` pass to it?**
  Exactly `--serial "$SERIAL" --output-dir "$DEST" "$@"` (`:46-47`), after `cd "$ROOT"` (`:28`)
  and after exporting the SDK platform-tools into `PATH` (`:24`). `$SERIAL`/`$DEST` are the
  first two positional arguments (`:11-12`); `"$@"` is everything after them, minus the
  rejected interaction flags (`:16-23`). It does **not** pass `--source-backdrop`,
  `--package`, `--settle-seconds`, or any APK argument — those keep the Python defaults.
  The wrapper's own second stage then calls `compare-reference.py` per shape with fixed
  `--glass-roi`, `--backdrop-roi 0,0,120,100`, `--source-backdrop assets/images/liquid-glass-reference-fixture.png`,
  `--require-backdrop-match --max-backdrop-mae 1.0` (`:50-68`).
* **Old `a4976c80` device / deleted `.perf-runs`?** `a4976c80` survives as the *default*
  `DEVICE_ID` in exactly one script (`benchmark-settings-isolation-android.sh:7`) and as
  historical prose (`docs/engineering/liquid-glass-reference-parity.md:96`,
  `docs/engineering/liquid-glass-design-system-acceptance-20261017.md:140`). No script points at
  a deleted `.perf-runs` subdirectory, but three script paths depend on `.perf-runs`
  content that Git does not carry (`§2.4`).

---

## 3. Metric definitions (formula → raw field → code)

All percentiles in this tree use the same nearest-rank form on a **zero-based** index with
Python `round()` (banker's rounding):
`value = sorted(v)[max(0, min(len-1, round((len-1)*q)))]` —
`scripts/performance/analyze-comments-trace.py:13-17`,
`scripts/performance/analyze-posttouch-windows.py:37-41`,
`scripts/performance/analyze-android-glass.py:43-48`.

| Metric | Exact formula | Raw field / source | Citation |
|---|---|---|---|
| Glass **MAE** (`mae_rgb_0_255`) | `mean(|ref−app|)` over all H×W×**3** uint8 channels of the aligned ROI | 8-bit sRGB pixels of `--reference` and `--android` after ICC→sRGB conversion | `compare-reference.py:138-142`, `:230-231`; ICC at `:26-36` |
| **PSNR** (`psnr_db`) | `10·log10(255² / MSE)`, `MSE = mean((ref−app)²)` over the same 3-channel array; `inf` when MSE = 0 | same pixels | `compare-reference.py:143`, `:153` |
| **SSIM** (`ssim_rgb_gaussian_11_sigma_1_5`) | `mean( ((2µxµy+C1)(2σxy+C2)) / ((µx²+µy²+C1)(σx²+σy²+C2)) )`, Gaussian window 11×11, σ=1.5 (radius 5), `C1=(0.01·255)²`, `C2=(0.03·255)²`; mean over H×W×channel | same pixels; `σxy` via `blur(xy) − µxµy` | `compare-reference.py:39-68`, `:154` |
| Edge F1 (`edge_f1_tolerance_1px`) | Sobel-ish half-difference gradient magnitude, per-image threshold `max(p85(|∇|), 8.0)`; precision/recall on 3×3-dilated masks; F1 | grey = channel mean of the ROI | `compare-reference.py:71-95` |
| Histogram TV (`mean_channel_histogram_tv`) | `Σ_c |H_ref,c − H_app,c| / 2 / 3`, 64 bins over 0–256, normalised | per-channel histograms | `compare-reference.py:144-150` |
| Changed-region **IoU** | `|ref_mask ∩ app_mask| / |ref_mask ∪ app_mask|`, mask = `max_c|img − source_backdrop| > threshold` (default 2) | `--source-backdrop` crop aligned to `--glass-roi` | `compare-reference.py:98-118`, `:239-248` |
| Changed-boundary F1 (1 px) | boundary = mask ∧ ¬erode3×3; precision/recall against 3×3-dilated counterpart | same masks | `compare-reference.py:106-116` |
| **Backdrop control MAE** (acceptance gate) | `mean(|ref−app|)` on `--backdrop-roi` (matrix always `0,0,120,100`), pass if `≤ --max-backdrop-mae` (1.0) | ROI outside the glass | `compare-reference.py:260-272`; matrix `:64-66` |
| `coreChangedShareAbove5` (capture readiness) | `mean( max_c|actual − source| > 5 )` over the preset interior shrunk by `inset=12 px`; pass if `≥ 0.4`; the control gate `mean(|actual−source|)` over `[:100,:120]` must be `≤ 1.0` first | `android-<preset>.png` crop vs fixture | `capture-reference-parity-android.py:166-175`, `:225-229` |
| **p95 present interval** (`actual_present_interval_ms.p95_ms`) | nearest-rank p95 of consecutive deltas between `ts` of Activity-layer `actual_frame_timeline_slice` rows: `(ts[i+1]−ts[i])/1e6` ms, `ts` sorted, `dur` **not** used | `actual_frame_timeline_slice` where `layer_name` starts with `TX - com.anonymous.NewHu/com.anonymous.NewHu.MainActivity` | `analyze-comments-trace.py:57-63`, `:125-127`, `:147-149`, `:179`, `:20-28` |
| Present intervals over 8.33 / 16.67 ms | counts of intervals `> 8.333` / `> 16.667` ms | same intervals | `analyze-comments-trace.py:181-182` |
| **Deadline-missed frames** | `Σ ("App Deadline Missed" in jank_type)` over Activity-layer actual rows | `actual_frame_timeline_slice.jank_type` | `analyze-comments-trace.py:140`, `:185` |
| **Deadline-miss rate** | `deadline_missed_frames / actual_frames`; scripts emit count + `actual_frames` (`:177`) only — the percentage in reports is computed by hand | derived | results doc `:202-206` (e.g. 49/1214 = 4.0 %) |
| Late / on-time presents | `present_type == "Late Present"` / `"On-time Present"` counts | `actual_frame_timeline_slice.present_type` | `analyze-comments-trace.py:141-142`, `:187-188` |
| App-layer duration p50…p99 | nearest-rank over `dur/1e6` of the same rows | `actual_frame_timeline_slice.dur` | `analyze-comments-trace.py:129-131`, `:178` |
| RN scroll callback interval | nearest-rank over `ts` deltas of `ReactScrollView.onScrollChanged` slices | `slice.name` on the app process | `analyze-comments-trace.py:151-153`, `:190-191` |
| Native scroll listener interval | same, for `Coordinator.onScrollChanged` slices | `slice.name` | `analyze-comments-trace.py:154-157`, `:192-193` |
| ACTION_MOVE dispatch interval | same, for `dispatchInputEvent MotionEvent ACTION_MOVE` | `slice.name` on thread `anonymous.NewHu` | `analyze-comments-trace.py:98-104`, `:158-160`, `:194-195` |
| Other app layers | per-layer frames/interval/deadline counts, kept **separate** to avoid double counting | all actual rows not matching the Activity prefix | `analyze-comments-trace.py:121-124`, `:166-173`, `:189` |
| **Sustained-inertia validity** | `changed_samples ≥ 20 ∧ offset_span_px ≥ 60 ∧ duration_ms ≥ 350 ∧ activity_frames ≥ 30` | post-`ACTION_UP` `NewHuGlass.*scrollY` counter window | `analyze-posttouch-windows.py:16-29` |
| Post-touch window end | `release_ns + post_touch_wait_ms`, clamped by the next gesture's `uptime_before` | `gestures.csv` `uptime_after` / `uptime_before` | `analyze-posttouch-windows.py:183-192` |
| Inertia window end | last post-release `scrollY` change `+ 20 ms` | counter CSV | `analyze-posttouch-windows.py:223-227` |
| SF presented Hz (tail) | `(n−1) / (max(actual)−min(actual))` over SurfaceFlinger `--latency` rows with `desired>0 ∧ actual>0` | `ActualPresentTime` column | `analyze-android-glass.py:70-89`, `:154-158` |
| SF present interval p50…p99 | nearest-rank over consecutive `actual` deltas | same rows | `analyze-android-glass.py:149-153`, `:192-195` |
| SF gaps > 1.5 periods | `Σ(interval > 1.5 × period)`, `period` = first line of the latency dump (ns) | same | `analyze-android-glass.py:159-160`, `:196` |
| GfxInfo percentiles | Android's own whole-sample bins, reported as-is, 1 ms granularity | `50th/90th/95th/99th percentile:` lines | `analyze-android-glass.py:102-105`, `:207-210` |
| GfxInfo legacy jank % | Android's 16 ms-threshold jank percentage, labelled `legacy_16ms` | `Janky frames: n (p%)` | `analyze-android-glass.py:205-206` |
| HWUI deadline misses | `Number Frame deadline missed:` integer | gfxinfo | `analyze-android-glass.py:214` |
| JS overlay medians | median of `[GLASS_JS] hz/fps/p50…p99/jank` samples | logcat | `analyze-android-glass.py:111-121`, `:197-203` |
| Native counter totals | sum of per-second `LiquidGlassPerf` deltas (`requests=`, `captures=`, `consumerInvalidateExecuted=`, …) | logcat | `analyze-android-glass.py:14-35`, `:122-126` |
| Cache hit share | `Σ(referenceBlurCacheHit > 0.5) / Σ(referenceBlurRequestEnabled > 0.5)` | Perfetto counters | `summarize-glass-cache.py:27-42` |

Metric cross-substitution is explicitly forbidden by the protocol: `gfxinfo` P95, frame duration,
FrameTimeline present interval and SurfaceFlinger are not interchangeable, and a whole-trace P95
is not scroll FPS (`AGENTS.md:28`; `analyze-android-glass.py:229`).

---

## 4. Minimum viable command sequence on the K70 Pro (`9ea3b4d2`)

Run from the repo root. These are the current correct arguments; exit codes are the scripts'
own gates (§5).

### 4.0 Preconditions (all four must hold or steps a/b abort)

```bash
cd /Users/lucky/Desktop/project/web/rn/NewHu
export PATH="$HOME/Library/Android/sdk/platform-tools:$PATH"

# 1) device reachable, awake, PIN unlocked
adb -s 9ea3b4d2 get-state
./scripts/tools/keep-device-awake.sh 60 9ea3b4d2 &   # logs .perf-runs/keep-awake.log

# 2) native-resolution captures only: the capture gate requires 1440x3200
adb -s 9ea3b4d2 shell wm size reset
adb -s 9ea3b4d2 shell wm density reset
adb -s 9ea3b4d2 shell wm size      # expect Physical size: 1440x3200

# 3) APK identity: local Release APK == installed base.apk (both gates compare SHA-256)
shasum -a 256 android/app/build/outputs/apk/release/app-release.apk
adb -s 9ea3b4d2 shell pm path com.anonymous.NewHu
adb -s 9ea3b4d2 shell sha256sum "$(adb -s 9ea3b4d2 shell pm path com.anonymous.NewHu | sed -n '1s/^package://p' | tr -d '\r')"
# rebuild+install if they differ (build: npm run android:release:arm64, package.json "android:release:arm64")

# 4) HyperOS colour transform off (or opt in to temporary neutralization for step a)
adb -s 9ea3b4d2 shell settings get system screen_paper_mode_enabled   # want: 0
```

The hashes above are what make `run-page-frame-timeline.sh:79-82` and
`capture-reference-parity-android.py:101-104` pass; today they differ
(`baseline.md:47-48`).

### (a) Static six-shape comparison against the pinned WebGL reference

```bash
export PATH="$HOME/Library/Android/sdk/platform-tools:$PATH"
OUT=.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix-$(date +%Y%m%d-%H%M%S)
GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1 \
  bash scripts/visual/run-reference-parity-matrix.sh 9ea3b4d2 "$OUT"
```

* Wrapper arguments: `9ea3b4d2` = serial, `$OUT` = destination, nothing else
  (`run-reference-parity-matrix.sh:7-13`). Do **not** add `--profile/--progress/--highlight`
  (`:16-23`).
* `GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1` is only needed when
  `screen_paper_mode_enabled=1`; the wrapper then sets it to `0`, sleeps 3 s, and restores the
  previous value from an `EXIT` trap (`:32-45`).
* Per-shape output: `$OUT/android-<shape>.png` (1440×840) and
  `$OUT/compare-<shape>/metrics.json` with `glass_roi.mae_rgb_0_255`,
  `glass_roi.ssim_rgb_gaussian_11_sigma_1_5`, `backdrop_control_roi.mae_rgb_0_255`
  (`:50-68`; `compare-reference.py:223-266`).
* Gate: `MAE ≤ baseline + 0.20` and `SSIM ≥ baseline − 0.004`, baselines at
  `:75-82`; pass line reads `PASS: six shapes did not regress against pinned baseline; pixel
  parity NOT established.` (`:107`).
* Precondition that has no substitute: `$ROOT/.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix/webgl-<shape>.png`
  must exist (`:25`,`:61`) — untracked (`§2.4`), each 1440×840 (verified with PIL).

For **interaction states** (not scoreable against the static references) call the capture script
directly (`docs/engineering/liquid-glass-takeover-20261016.md:65-70`):

```bash
python3 scripts/visual/capture-reference-parity-android.py \
  --serial 9ea3b4d2 --output-dir .perf-runs/liquid-glass-next/interaction-toggle-0 \
  --preset small --profile toggle --progress 0.0
python3 scripts/visual/check-reference-interaction.py \
  --idle  .perf-runs/liquid-glass-next/interaction-toggle-0/android-small.png \
  --pressed .perf-runs/liquid-glass-next/interaction-toggle-1/android-small.png \
  --output .perf-runs/liquid-glass-next/interaction-toggle-gate.json
```

(`check-reference-interaction.py:19-26`; the ROI defaults `524,329,392,182` are crop-space, so the
inputs must be the 1440×840 crops — `:34-38`, confirmed by the stored gate at
`.perf-runs/liquid-glass-reference-parity/takeover-controlled-progress/toggle-interaction-gate.json`.)

### (b) Page scroll present cadence + deadline misses

```bash
DEVICE_ID=9ea3b4d2 \
APP_ID=com.anonymous.NewHu \
INTERACTION_MODE=inertia \
TRACE_DURATION_MS=18000 \
POST_TOUCH_WAIT_MS=2600 \
FLING_MS=280 FLING_FROM_Y=2200 FLING_TO_Y=1720 \
bash scripts/performance/run-page-frame-timeline.sh \
  themeSet .perf-runs/liquid-glass-next/page-inertia-themeSet-$(date +%Y%m%d-%H%M%S)
```

* `PAGE` must be one of the 15 routes at `:36-55`; `themeSet`/`settings`/`home` are the only ones
  with a native route gate (`:111`); `question`/`people` additionally require
  `BENCHMARK_QUERY=<id=…|urlToken=…>` (`:57-60`).
* `INTERACTION_MODE=inertia` gives three alternating `FLING_MS` swipes with `POST_TOUCH_WAIT_MS`
  windows and is the only mode that produces the counter CSV + post-touch report
  (`:155-169`, `:217-222`).
* Read back:
  `jq '.frame_timeline.actual_present_interval_ms.p95_ms, .frame_timeline.actual_frames, .frame_timeline.app_deadline_missed_frames' $OUT/trace-analysis-summary.json`
  (`analyze-comments-trace.py:174-196`, `:225`);
  `jq '.windows[].released_inertia.valid_continuous_inertia' $OUT/post-touch-summary.json`
  (`analyze-posttouch-windows.py:285-302`).
* Minimum admissible evidence: `valid_continuous_inertia == true` for the window being quoted
  (`analyze-posttouch-windows.py:22-29`), and the Activity layer must be the one measured
  (`:11`, `analyze-comments-trace.py:125-127`) — do not quote `other_surface_layers`.
* GfxInfo-path alternative for the same page (no Perfetto, tail-window cadence):
  `DEVICE_ID=9ea3b4d2 RUNS=5 bash scripts/performance/benchmark-page-android.sh themeSet`
  then read `summary.md` (`analyze-android-glass.py:220-254`).

### (c) Perfetto trace with the glass counters

The trace and counters already come out of step (b) (`liquid-glass-counters.csv`,
`glass-cache-summary.json`). To record standalone:

```bash
TP="$HOME/.local/share/perfetto/prebuilts/trace_processor_shell-d29864d1ba3b3685"
CFG=scripts/performance/configs/android-route-frametimeline.pbtxt
sed 's/duration_ms: *[0-9]\+/duration_ms: 18000/' "$CFG" > /tmp/newhu-glass.pbtxt
adb -s 9ea3b4d2 shell perfetto --txt --background-wait -c - \
  -o /data/misc/perfetto-traces/newhu-glass-manual.pftrace < /tmp/newhu-glass.pbtxt
# ... drive the app while the trace runs (18 s) ...
adb -s 9ea3b4d2 pull /data/misc/perfetto-traces/newhu-glass-manual.pftrace \
  .perf-runs/liquid-glass-next/newhu-glass-manual.pftrace
"$TP" -Q "select ct.name,c.ts,c.value from counter c join counter_track ct on ct.id=c.track_id where ct.name like 'NewHuGlass.%' order by c.ts" \
  .perf-runs/liquid-glass-next/newhu-glass-manual.pftrace \
  > .perf-runs/liquid-glass-next/liquid-glass-counters.csv
python3 scripts/performance/summarize-glass-cache.py \
  .perf-runs/liquid-glass-next/liquid-glass-counters.csv \
  --output .perf-runs/liquid-glass-next/glass-cache-summary.json
```

* Counters exist only while Android tracing is active:
  `LiquidGlassTrace.isEnabled() = Build.VERSION.SDK_INT >= 29 && Trace.isEnabled()`
  (`project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/telemetry/LiquidGlassTrace.kt:8-20`),
  which the config provides through `atrace_categories` + `atrace_apps`
  (`configs/android-route-frametimeline.pbtxt:14-21`).
* Counter names are `NewHuGlass.<name>` via `Trace.setCounter`
  (`LiquidGlassTrace.kt:18-19`); the ones the summary needs are emitted in
  `backdrop/GlassViewController.kt:556-567` (`referenceBlur*`).
* There is **no** `dumpsys` path for these counters — logcat tags and trace counters only
  (`docs/engineering/liquid-glass-next/native-render-chain.md:459`).
* Config budget: 64 MiB ring (`configs/…pbtxt:1`); the ThemeSet script raises it to 384 MiB and
  `duration_ms: 90000` (`run-theme-release-repeat.py:263-269`) and still pulls a loss check.

---

## 5. Invalidation traps: enforced vs documented-only

| Trap | Enforced (quoted) | Documented only |
|---|---|---|
| **Warm deep-link yields wrong route/state** | Capture forces a cold start **per preset**: `adb("shell","am","force-stop",args.package)` then `am start -W … -d shlex.quote(uri)` (`capture-reference-parity-android.py:127-137`), and rejects unless `dat={uri}` appears in `dumpsys activity activities` (`:145-148`) and `topResumedActivity` is set (`:139-141`). Page runner: `assert-route-ready.py` over the native UI tree, 3 attempts then `exit 4` (`run-page-frame-timeline.sh:107-130`). | `docs/performance/liquid-glass-reference-parity-results.md:30-34` ("a later warm preset deep link sometimes changed the route label while the backdrop Consumer showed only a translucent outline"); `AGENTS.md:31` lists warm re-entry as a *required* ThemeSet case, not an invalid one |
| Warm launches used **without** any gate | — | `benchmark-android-glass.sh:36` launches the benchmark route with `am start -W -d …` and **no** `force-stop`, so scene N can inherit scene N-1's process state (contrast `benchmark-local-glass-android.sh:42`, `benchmark-page-android.sh:79`, `benchmark-settings-isolation-android.sh:34`, which all force-stop). Its own mitigation is only the SF latency-clear ring reset (`:113-116`) |
| **`&` in deep links silently dropped** | `escaped_uri="${uri//&/\\&}"` (`run-page-frame-timeline.sh:65`, `benchmark-page-android.sh:77`, `benchmark-android-glass.sh:35`, `benchmark-local-glass-android.sh:41`, `benchmark-settings-isolation-android.sh:33`) and `shlex.quote(uri)` in Python (`capture-reference-parity-android.py:136`) with the `dat=` verification above | `AGENTS.md:35`; `docs/engineering/liquid-glass-takeover-20261016.md:48-55` ("different purported interaction screenshots had bit-identical glass pixels") |
| **APK hash mismatch** | `run-page-frame-timeline.sh:69-90` writes `release_install_match=MATCH|MISMATCH` then `exit 3` ("Release validation refused"); `capture-reference-parity-android.py:92-104` compares SHA-256 of the local APK against `exec-out cat base.apk`; `run-theme-release-repeat.py:234-248` writes `apk-hash-match.txt` and raises `"Local and installed APK bytes differ"` | `AGENTS.md:30`; `docs/engineering/liquid-glass-performance-takeover-20261016.md:82-83` records a run discarded for exactly this |
| **Stale bundle / Metro** | nothing in any script | `AGENTS.md:34`: healthy cold build ≈ 3000 modules, `(1 module)` proves nothing; `pkill -f "expo start"`, `watchman watch-del/watch-project`, `expo start --clear`, check `adb reverse --list` |
| **"built from this worktree" is unproven** | `run-page-frame-timeline.sh:68` **writes** `source=working-tree-built-as-Release` into `environment.txt` — a label, not a check. The only real evidence kept is `git status --porcelain=v2` plus 6 file SHA-256s (`:91-98`) | protocol asks for HEAD + dirty + source SHA + APK SHA per round (`AGENTS.md:30`) |
| **Eye Comfort colour transform** | `capture-reference-parity-android.py:111-118` aborts when `screen_paper_mode_enabled=1`; wrapper neutralizes+restores via `EXIT` trap (`run-reference-parity-matrix.sh:32-45`) | rationale in `docs/engineering/liquid-glass-takeover-20261016.md` (pinned references captured without the transform); note both gates are **uncommitted** local edits |
| **Blank/late render passes an optical check** | two-part gate: outside-backdrop control MAE ≤ 1.0 **and** interior `changed_share ≥ 0.4` before the capture is accepted (`capture-reference-parity-android.py:154-181`), retried every 1 s up to `--ready-timeout-seconds` | `docs/performance/liquid-glass-reference-parity-results.md:31-34` ("rejects captures without an active optical sample"); `results:60-63` shows an invalid capture rejected by the control |
| **Static reference scoring a pressed state** | `run-reference-parity-matrix.sh:16-23` refuses `--profile/--progress/--highlight`; `check-reference-interaction.py:57` labels itself `"no WebGL parity or animation claim"` | `AGENTS.md:33` ("静态参考图禁止用来给按下态打分") |
| **Double counting app surfaces** | Activity BLAST layer is isolated by prefix `TX - com.anonymous.NewHu/com.anonymous.NewHu.MainActivity`; other layers reported separately (`analyze-comments-trace.py:121-127`, `:166-173`) | `docs/engineering/liquid-glass-reference-parity-results.md:93-98` (Consumer.onDraw per frame vs Activity frames) |
| **Ring-buffer overwrite / zero-scroll-range / failed gesture** | not checked by `run-page-frame-timeline.sh`; ThemeSet runs record `error`/`data_loss` stats out-of-band | `AGENTS.md:30` ("PID、手势失败、冷启动未进目标页、trace 环形缓冲覆盖、零滚动范围必须标记无效"); `results:99-102` records `ftrace_setup_errors=47` as *not* evidence of success |
| **Synthetic ADB input treated as finger input** | header of every artefact says so: `interaction_mode`/`action_description` (`run-page-frame-timeline.sh:67-68`), `synthetic_input: True` (`analyze-posttouch-windows.py:342`), `"input=ADB synthetic swipes…"` (`run-theme-release-repeat.py:243`) | `AGENTS.md:32`; `results:121-124` |
| **Stale accumulator reuse across scenes** | gfxinfo reset + SF latency-clear at the measurement boundary (`run-page-frame-timeline.sh:133-134`, `benchmark-android-glass.sh:116`, `benchmark-local-glass-android.sh:60-62`) | `benchmark-android-glass.sh:114-115` comment ("Otherwise an idle route can inherit presents from the preceding scene") |
| **Tail-window vs whole-sample confusion** | column names encode it: `_last_window`, `_whole_sample`, `non_fps` (`analyze-android-glass.py:168-210`) | `analyze-android-glass.py:229`; `AGENTS.md:28` |
| **Stale provider counter after route remount** | per-gesture track selection by observed movement / max offset (`analyze-posttouch-windows.py:85-118`, `:196-212`) | `results:73-79` |

---

## 6. Fixtures

| Object | Path | Pixels | Status |
|---|---|---|---|
| Fixture directory | `scripts/visual/fixtures/` | — | **empty** (0 entries) |
| Shared backdrop (tracked) | `assets/images/liquid-glass-reference-fixture.png` | **1440 × 840** RGB | tracked; regenerable by `generate-reference-background.py` (`SCALE=3.5`, `:6-8`) but that **overwrites the tracked asset** and depends on macOS fonts (`:27-32`) |
| Pinned WebGL references | `.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix/webgl-{small,long,circle,rect,dialog,capsule}.png` | **1440 × 840** each | untracked (`.gitignore:52`); provenance `webgl-capture-manifest.json`: commit `0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80`, Chrome CDP readback, `DPR 3.5`, `canvasPx [1440,840]`, `kawaseBlur false` |
| Android crops | same dir, `android-<shape>.png` | **1440 × 840** | untracked; `crop((0,1180,1440,2020))` of the full screencap (`capture-reference-parity-android.py:162`) |
| Android full frames | same dir, `android-<shape>-full.png` | **1440 × 3200** | untracked; must be exactly this size (`:159-160`) |
| Interaction-state crops | `.perf-runs/…/takeover-controlled-progress/{toggle,slider,tab}-{0,1}/android-small.png` | 1440 × 840 (+ `-full` 1440 × 3200) | untracked; the inputs the existing interaction gates were computed on |

Preset geometry used for both capture gating and comparison ROIs (`capture-reference-parity-android.py:20-27`,
duplicated literally in `run-reference-parity-matrix.sh:52-58`):

| Preset | x, y, w, h (in the 1440 × 840 crop) |
|---|---|
| small | 524, 329, 392, 182 |
| long | 90, 294, 1260, 252 |
| circle | 580, 280, 280, 280 |
| rect | 405, 210, 630, 420 |
| dialog | 125, 105, 1190, 630 |
| capsule | 279, 266, 882, 308 |

The two ROI lists must stay in sync by hand — they are not shared code.

---

## 7. Exit-code map (what a failed run actually means)

| Code | Source | Meaning |
|---|---|---|
| 2 | `run-page-frame-timeline.sh:52-54`, `:58-60`, `:172-174`; `run-reference-parity-matrix.sh:9`, `:20` | unsupported page / missing `BENCHMARK_QUERY` / `animation-toggle` misuse / bad wrapper args / interaction flag rejected |
| 3 | `run-page-frame-timeline.sh:80-81`, `:84-85`, `:88-89` | installed APK ≠ local APK, package absent, or APK file absent |
| 4 | `run-page-frame-timeline.sh:120-122`; `run-reference-parity-matrix.sh:36` | page identity could not be confirmed / Eye Comfort active without opt-in |
| 1 | `benchmark-settings-isolation-android.sh:42-43`, `:67-68`, `:76-77`; `benchmark-local-glass-android.sh:48-49`; `capture-reference-parity-android.py:94/99/103/114/123/141/148/160/177` (`SystemExit`); `run-reference-parity-matrix.sh:106` | readiness marker never seen / capture gate or regression gate failed |

Anything that reaches `PASS` in the visual wrapper is explicitly not a parity claim
(`run-reference-parity-matrix.sh:107`), and any trace number without a
`valid_continuous_inertia: true` window is not a scroll-performance result
(`analyze-posttouch-windows.py:22-29`).

## 逐像素 A/B 机制（可复现）

同场景对比「逐面渲染」与「单 pass」的唯一可靠做法是**同一个构建、同一个画面**切换路径，
否则两次截图的内容差异会把玻璃差异完全淹没（本会话已被这个坑误导过一次：一次「MAE 0.062」
其实是开关没生效）。

步骤：

```bash
# 1) 装当前构建
adb -s $DEVICE_ID install -r -d android/app/build/outputs/apk/release/app-release.apk

# 2) 同一个确定性夹具，pass 开 / 关
for p in 1 0; do
  adb -s $DEVICE_ID shell am force-stop com.anonymous.NewHu
  adb -s $DEVICE_ID shell am start -a android.intent.action.VIEW \
    -d "newhu://dev/glass-reference-parity?preset=capsule&highlight=rim&pass=$p" \
    -n com.anonymous.NewHu/.MainActivity
  sleep 9
  adb -s $DEVICE_ID exec-out screencap -p > ab-pass-$p.png
done

# 3) 玻璃 ROI 度量（注意 & 必须转义，否则参数在设备端被截断）
python3 scripts/visual/compare-reference.py \
  --reference ab-pass-0.png --android ab-pass-1.png \
  --glass-roi "203,1030,819,300" --output-dir compare-ab
```

夹具的两个胶囊由 `?pass=` 之外的参数固定：同一个背景图、同一组材料 token、无动画，
所以两张图除了玻璃路径没有别的变量。

## 结果（2026-11-15，构建 `03f4fb3a…` 之后）

| 场景 | 全帧 MAE | 玻璃 ROI MAE | 玻璃 ROI SSIM |
|---|---|---|---|
| 两个胶囊，同材质（surface） | 0.0033 | **0.0** | **1.0** |
| 两个胶囊，不同材质（surface + menu） | 0.1377 | **0.0** | **1.0** |

> **这两行已作废。** 当时的 pass 节点是 `622x-475`（`setPosition` 用错重载），从未绘制，
> 两张图其实都是逐面渲染。用 `?pass=2` 的固定色探针一测即破：探针色像素 0 个。
> 修正节点几何与绘制顺序后的真实结果见 `STATUS.md` 第 18 轮；第 19 轮把"整层场景"改为
> "只输出玻璃"后，形状外差异归零、玻璃内 MAE 0.028/0.006、SSIM 0.9997/0.9999，pass 恢复开启。
> 复现时必须同时确认 `pass drawn=N` 日志与 `?pass=2` 探针，否则很容易测到的是同一条路径。

### 这条结论的边界

- MAE 恰好为 0 说明 pass 输出与逐面输出**等价**，但它本身不能证明"屏幕上的玻璃是 pass 画的"。
  机制证据来自另一条线索：阈值 1 时搜索栏出现内容重影 —— 只有消费者被隐藏、pass 接管绘制
  才会出现那种双重呈现，说明消费者隐藏与 pass 绘制这条链是通的。
- 不同材质的两张图也完全相同，说明"pass 内共用最大模糊半径"这个限制在这两种材料下**没有触发差异**
  （两者有效模糊在本配置下一致），所以这个限制目前**既未被证实也未被证伪**，需要专门的探针再测。
- 未覆盖：交互按压态、滚动中的动态采样、`themeBackdrop` 来源。

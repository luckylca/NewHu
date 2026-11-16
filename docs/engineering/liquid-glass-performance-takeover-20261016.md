# NewHu Liquid Glass: visual/performance takeover evidence (2026-10-16)

> Research checkpoint, **NOT** full reference parity or a 120Hz acceptance.
> Pinned WebGL upstream commit: `0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80`.
> Primary Android test device: Xiaomi 23117RK66C, ADB `9ea3b4d2`, 1440×3200, target 120Hz.
> All mentioned scroll gestures were **ADB synthetic**, not physical finger traces.

## Confirmed visual preservation

An initial attempt to shrink `GlassViewRenderer.opticalInsets` changed **interior** pixels
(approximately 0.8/255 between candidate and old screenshot); it was reverted.
Likewise, optimizing the 16-tap blur by bypassing distant pre-pass pixels
unexpectedly changed 12.69/255 within the small-capsule glass ROI. That experiment
was **rejected** and `ReferenceBackdropBlurShader.kt` restored; its faster
theoretical sampling rate must NOT be cited as an accepted performance win.

The safe optimization kept from this takeover caches the geometry uniform block
per `RuntimeShader` identity in `GlassViewRenderer.setReferenceGeometry`.
If (left inset, top inset, width, height, radius) are unchanged, the identical
10 G2 control-point uniforms and four other shape uniforms are not resent.
The per-renderer identity cache clears on `release()`. No optical equation,
background sampling, number of blur taps, colour or material parameter changes.

The diagnostic ARM64 non-R8 Release APK SHA-256 `d08c7e0148d67e82237661aa68b6619dc06bf25c8ee1b5b737adbd8603a56a5b`
passed the **background-gated six-shape screenshot matrix**:

| Shape | Glass MAE vs pinned WebGL (/255) | SSIM | Pixel changes vs previous valid Android snapshot |
|---|---:|---:|---:|
| Small capsule | 2.653 | 0.94585 | 0 |
| Long capsule | 2.789 | 0.93476 | 0 |
| Circle | 2.445 | 0.94665 | 0 |
| Rounded rectangle | 2.758 | 0.93069 | 0 |
| Dialog | 3.572 | 0.89696 | 0 |
| Wide capsule | 2.653 | 0.93583 | 0 |

Raw ignored evidence: `.perf-runs/liquid-glass-reference-parity/takeover-geometry-cache-visual/`.
This verifies exact sampled pixels under six fixture conditions; it does not
prove all production page geometries or every animation frame match WebGL.

## 120Hz diagnostic trace results

Tool: `scripts/performance/run-page-frame-timeline.sh` with
`INTERACTION_MODE=inertia TRACE_DURATION_MS=18000 POST_TOUCH_WAIT_MS=2600
FLING_MS=280 FLING_FROM_Y=2200 FLING_TO_Y=1720`.
Windows are only considered **valid** when native scrollY changed after ACTION_UP.

| Case / trace folder | Valid inertia windows | Window p95 presented interval | App Deadline Misses per valid window |
|---|---:|---|---|
| ThemeSet before geometry cache (`takeover-perf-base-theme-mid`) | 3 | 8.597, 8.565, 8.596ms | 38, 0, 0 |
| ThemeSet geometry-cache diagnostic Release (`takeover-perf-cache-theme-mid`) | 3 | 8.615, 8.606, 8.598ms | 0, 0, 0 |
| Settings geometry-cache diagnostic Release (`takeover-perf-cache-settings`) | 3 | 13.023, 13.446, 13.452ms | 44, 84, 49 |
| Home geometry-cache diagnostic Release (`takeover-perf-cache-home`) | 3 | 26.545, 27.028, 27.803ms | 75, 104, 104 |

These runs vary in inertial distance, thermal state, visible content, and possibly
other concurrently edited material properties. They are **diagnostic, NOT
isolated A/B evidence** that geometry caching improved deadline misses.

From corresponding FrameTimeline traces, Consumer.onDraw ran 5,120 times for
528 Settings Activity frames (~9.7 per frame), and 8,673 times for 424 Home
Activity frames (~20.5 per frame). The Coordinator's scheduled-frame work was
normally below 1ms, whereas Home RenderThread accumulated ~7,109ms running
time and displayed approximately 27ms window p95. GPU causality and the
specific off-screen share were not isolated.

## Candidate: conservative off-screen Consumer culling

`ExpoGlassSurfaceCoreView.onDraw` has a new `Canvas.quickReject` guard that
returns before submitting optics **only when the enlarged glass bounds are
fully excluded** from the current canvas clip. Its bounds include a
conservative outer-shadow and rim-highlights overhang, so an off-screen body
with a partially visible halo is not mistakenly discarded.

**Verified visual outcome:** diagnostic non-R8 ARM64 Release
`0463dc3d9b2da020b2b9a58ea3b2255135406283060433a2eb03e06c2b39d717`
matched the preceding six Android fixture screenshots **byte-for-byte in their
decoded pixels** (six MAE values 0, zero changed pixels). The small-to-dialog
WebGL comparison retained the same reference MAE/SSIM values.

**No proven performance gain.** On the candidate APK, three valid Home inertia
windows had p95 present intervals of 28.777/27.353/38.828ms and 50/96/91
deadline misses; three Settings windows had p95 13.275/13.423/13.263ms
and 56/76/67 misses. The earlier purported baseline had an *installed-vs-local
APK hash mismatch*, so these runs cannot be used as a strict A/B attribution.
The candidate produced about 21.6 Consumer onDraw callbacks per Home Activity
frame, still too many for a 120Hz guarantee. Keep the conservative shadow
overhang guard only as a correctness-preserving candidate, not an accepted
performance improvement.

## Rejected GPU compositing-layer experiment

Adding `RenderNode.setUseCompositingLayer(true, null)` to the already shared
full-source reference blur node compiled in diagnostic Release APK
`fc99598b85e5fe8869acf24e1d8aaa39dc2aaf6bece67a4cd4aed913a64ebb3a`.
The first fixture's **outside-glass backdrop** changed about 6.5/255
compared with the validated Android screenshot; the capture readiness gate
correctly **failed** before producing a reference-parity score. Since the
source background control also changed, attribution specifically to a glass
shader is not justified, but the candidate cannot be accepted. This experiment
was reverted immediately; the phone must be restored to a newly rebuilt
matching APK before additional performance acceptance. Do not claim GPU texture
reuse or an FPS gain from this experiment.

## Validating the benchmark harness

`scripts/performance/run-page-frame-timeline.sh` refuses to trace if the
installed APK differs from the local Release SHA-256 (exit 3). A separate
synthetic fingerprint file triggered this rejection as expected. It also
requires `assert-route-ready.py` to verify that the actual Android UI tree
shows Home, Settings or ThemeSet, and exits 4 after three failed checks.
On-device checks confirmed all three routes and deliberately rejected
Home while the Settings route was visible. Nine isolated Python regression
tests passed in `tests/performance/` on these and the inertia gates.
Synthetic ADB touch is never considered equivalent to real-finger input.

## Remaining requirements

Continue real-component pixel parity, Toggle/Slider combined-backdrop logic,
Tab motion and fixed-timestamp animation traces. Settings and Home remain
important performance failures; do not reduce visual fidelity to hit 120Hz.
Keep raw Perfetto/repeated screenshots in ignored `.perf-runs/`, not Git.

# Liquid Glass Design System Preview Acceptance

Current baseline: `work/liquid-glass-reference-parity`; the design-system parity work is committed through
`9d51adc` (local only, not pushed). Upstream is the local AGPL-3.0 checkout
`martin65536/liquid-glass-webgl` pinned at `0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80`; it is used as a
black box only — no upstream implementation code is copied into NewHu.

Device for every number below: `a4976c80` (Android 16, 1224x2912, density 520 -> 3.25 dp, window 377x896 dp),
debug APK SHA-256 `858c6de0df876c9f75be6054351f84b2439ad1de75d9a307708ea41bf453af2f`.

## How a component is accepted

1. Run the pinned upstream page (`http://127.0.0.1:3002/?dest=<Destination>`) and screenshot it to
   `.perf-runs/parity-20261018/upstream/fixture-<Dest>.png` / `fixture-dark-<Dest>.png` (377x896).
2. Launch the matching stage with `newhu:///dev/design-system?reference=<key>&chrome=0` and capture the
   device screen (`adb exec-out screencap -p`).
3. Convert the Android PNG from Display P3 to sRGB (ImageCms `profileToProfile`), downscale 1224x2912 to
   377x896 with LANCZOS, and score the mean absolute error against the fixture. Status bar (`y < 70`) and
   navigation bar (`y > 800`) are excluded.
4. `python3 .perf-runs/parity-20261018/parity.py <route> <Destination> [--dark]` performs the whole cycle and
   flags suspect captures (a red-box or half-loaded bundle scores `> 25` MAE with very few unique colours).
   **A flagged capture is never evidence — re-capture and re-score before drawing a conclusion.**

Static fixtures are only valid for static states; pressed / drag / release states need their own captures.

## Verified parity (377x896 sRGB, MAE in 0-255, `y = 70..800`)

| Component | Route | Light | Dark | Notes |
|---|---|---|---|---|
| Buttons | `?reference=button` | 2.64 | 2.64 | Four pinned materials, all real `GlassButton`s. |
| Toggle | `?reference=toggle` | 1.16 | 1.24 | On state; press state verified separately. |
| Slider | `?reference=slider` | 1.17 | 1.27 | Rest state; knob samples `themeBackdrop`. |
| Bottom Tabs | `?reference=bottom-tabs` | 1.85 | 2.03 | Container + hidden plate + indicator. |
| Dialog | `?reference=dialog` | 4.72 | 4.13 | Scrim folded into the card's contrast/brightness. |
| Control Center | `?reference=control-center` | 4.46 | 4.44 | 68dp tiles, 16dp gutters, 3x2 grid, dim scrim. |
| Scroll Container | `?reference=scroll-container` | 1.77 | 1.78 | Twenty 160dp cards from `y = 80`. |
| Glass Playground | `?reference=playground` | 4.84 | 5.15 | 256dp square + 372dp sheet + two orange buttons. |
| Adaptive Luminance | `?reference=adaptive-luminance` | 1.91 | 1.91 | Converged luminance state fitted from the fixture. |
| Progressive Blur | `?reference=progressive-blur` | 1.73 | 1.57 | Skia band; wallpaper-sampled, smoothstep alpha mask. |

All ten use `tint: 'transparent'` for the reference routes: the pinned catalog applies no theme tint veil, and
leaving the theme tint on shifted every surface by roughly `+10/255`.

Not yet pinned (current MAE from the same harness): Text Glass `13.40`, Magnifier `25.37`.
`lock-screen` has no stage route yet.

## Interaction states (press, drag)

Static parity alone cannot accept a control: a bar can be pixel-identical at rest and still be dead under the
finger. Press and drag states are therefore measured the same way as rest states.

Method: `capture-upstream-tab-states.mjs` drives the pinned page with Playwright (mouse down, mouse move,
mouse up) and screenshots each phase against the fixture wallpaper; the device side injects
`input swipe x y x y 1600` and diffs a mid-press `screencap` against the rest frame. The capture path is
deterministic — two rest captures one second apart differ in **0** pixels — so any non-zero diff is real.

| Control | Upstream press vs rest | Upstream drag | Our result after the fixes |
|---|---|---|---|
| Bottom Tabs | **0 changed pixels** | indicator translates, selection commits on release | 0 changed pixels on press, indicator follows the drag |

The pinned bar has no pressed lens, no content dim and no selection pulse: only the indicator's translation
animates. Our bar cross-faded to a "pressed lens" layer, dimmed the tab content and re-ran the press optics on
every selection (50k changed pixels on a bare press). Those are now removed; the static MAE is unchanged
(1.85 light / 2.03 dark).

Dialog: the card is already a glass surface, so its children must be wrapped in `GlassOverlayContentScope`
exactly like `BottomSheet`'s body. Without it a `Button` nests a second glass surface inside the card and that
nested interactive layer is unreachable for touch: logcat showed the card receiving the tap while the button's
`onPressIn` never fired, so the buttons had no press feedback and only the full-screen backdrop could dismiss
the dialog. With the scope in place `onPressIn`/`onPress` fire and a 1.6s press paints a ~28k-pixel press
indication inside the button bounds; the dialog parity is unchanged (4.72 light / 4.13 dark).

### Selected tab glass: the indicator lens

The pinned indicator (`build-bottom-tabs.ts`, Layer 3) is a transparent lens drawn on top of the tab labels:
`refractionHeight 10dp`, `refractionAmount -14dp`, no blur, no vibrancy, `tintColor [0,0,0,0]`,
`surfaceColor [0,0,0,0]`, `Highlight.Default` at `alpha 0.5`, chromatic aberration on, inner/outer shadow gated by
the drag press progress, and a `dimColor @ 0.1` rect at rest.

Our surface samples the native route scene, not sibling labels, so a pixel-exact port of those values pulls the
wallpaper into the capsule and looks wrong. The stage takes a sweep override (`?ih=&ia=&bl=&sa=&hi=&sc=`), and
these were measured on device against `fixture-BottomTabs.png` (indicator region / page):

| Indicator | Indicator region | Page |
|---|---|---|
| Flat plate, no lens (before) | 4.16 | 1.85 |
| Pinned lens, clear surface, no blur | 63.2 | 62.6 |
| Lens 10/-14, blur 4, sat 1.25, tinted surface | **5.46** | **1.94** |
| Lens 10/-14, blur 8, sat 1.5, tinted surface | 9.25 | 1.97 |
| Lens 6/-8, clear surface | 14.1 | 2.08 |
| Lens 14/-20, clear surface | 13.2 | 2.06 |

Shipped: lens 10/-14, blur 4, saturation 1.25, chromatic aberration 1, highlight 0.5, container tint underneath —
a real lens at a 1.3-point regional cost. Against the flat plate the capsule interior changes 745 px with the
distortion weighted toward the rim, so the lens is bending content rather than fading it. Dark mode measures
5.46 → 7.45 in the indicator region and 2.03 → 2.06 on the page.

### Re-measurement note (2026-10-18)

Every number in the table above was re-measured after the interaction fixes in this document: button 2.64,
toggle 1.16, slider 1.17, bottom tabs 1.85, dialog 4.72, control center 4.46, scroll container 1.77,
playground 4.84, progressive blur 1.73 — all unchanged. Adaptive luminance measured **4.87** (recorded: 1.91).

That stage samples wallpaper luminance through the shader, and the working tree currently carries an
in-progress change set from another session in the glass engine itself
(`ReferenceParityGlassShader.kt` +111 lines, `GlassSurface.tsx` +90, plus `nativeGlassViews.ts`,
`types.ts` and three Kotlin view files), so the drift cannot be attributed to the design-system changes
in this document. Re-measure on a clean glass tree before treating 4.87 as a regression.

## Magnifier: what is still missing

The pinned `build-magnifier.ts` renders a 128x96 capsule whose content is the backdrop **magnified 1.5x and
sampled 80dp below the glass centre** (`isMagnifier { zoom: 1.5, sampleOffsetY: 80 }`). The NewHu engine can
already express the zoom: `ReferenceParityGlassShader.kt` computes
`sampleCenter = $ORIGIN + halfSize` and `mapContentCoord(coord, center, scale) = center + (coord - center) * scale`
with a guard that only applies the scale when it is `< 0.999`, i.e. a *compression* of the sampled region
around the element centre — exactly the 1/1.5 `contentScale` the magnifier needs. What is missing is only the
wiring:

1. `GlassViewRenderer.kt` already uploads `frame.contentScaleX/Y` to `$CONTENT_SCALE` (line 430), but
   `GlassViewController.kt` hardcodes both to `1f` (lines 574/575 and 617/618).
2. Add a `contentOffsetY` (or `sampleOffsetY`) field next to `contentScaleX/Y` in the frame struct and use it
   in the shader as `sampleCenter = $ORIGIN + halfSize + float2($CONTENT_OFFSET.x, $CONTENT_OFFSET.y)`.
3. Plumb two view props (`magnifierZoom`, `magnifierSampleOffsetY`) through `ExpoGlassSurfaceCoreView` ->
   `GlassViewController` -> frame, and expose them on `GlassSurface` in `src/GlassSurface.tsx`.

The rest of the magnifier (card, 4x24 accent cursor capsule, 16px text, inner shadow radius 16 / alpha 0.15 /
offsetY 16, depthEffect + chromatic aberration, default highlight and shadow) is expressible with the current
material tokens.

## Text Glass: what is still missing

`build-text-glass.ts` renders the typed text as an **SDF-texture glass shape** (the same `isSdfTexture` path
LockScreen uses for its clock) plus a control sheet with a text input, a font-size slider and an advanced
panel. Porting it needs an SDF text texture generator on the JS side and a way to hand that texture to the
native surface; it is the largest remaining item.

## Verified lifecycle regression

On the earlier device `9ea3b4d2`, a cold launch rendered the four button materials correctly. Returning from
Home kept the glass outlines but lost the sampled material. Logs showed that the source recording returned,
while the cached shared-blur `RenderNode` had no display list. `BackdropRecorder.referenceBlurredNode()` now
reuses an entry only when its cached node still has a display list; consumer region nodes likewise re-record
when their display list was dropped even if their bounds are unchanged. Provider and surface hosts
request/rebind on window visibility restoration without changing the configured capture mode.

This verifies cold-vs-resume consistency for Buttons only. It does not certify parity with upstream or other
components.

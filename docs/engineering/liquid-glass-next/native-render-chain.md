# Native render chain — one frame of the Liquid Glass pipeline

Evidence base: working tree at HEAD `4a567464feb5b17628399af754029b2cf8905541` (`chore: make native patching idempotent and clear lint debt`, 2026-11-11 22:29 +0800), **dirty** (all files below are modified in the working tree; line numbers are the working-tree lines, not HEAD's). No source was changed and no build was run for this report.

Path legend for the `file.kt:LINE` citations:

| short | absolute path |
|---|---|
| `ExpoGlassCoreModule.kt` | `project/react-native-liquid-glass/android/src/main/java/expo/modules/newhuliquidglass/ExpoGlassCoreModule.kt` |
| `ExpoGlassProviderCoreView.kt` | `project/react-native-liquid-glass/android/src/main/java/expo/modules/newhuliquidglass/ExpoGlassProviderCoreView.kt` |
| `ExpoGlassSurfaceCoreView.kt` | `project/react-native-liquid-glass/android/src/main/java/expo/modules/newhuliquidglass/ExpoGlassSurfaceCoreView.kt` |
| `CoreLiquidGlassRegistry.kt` | `project/react-native-liquid-glass/android/src/main/java/expo/modules/newhuliquidglass/CoreLiquidGlassRegistry.kt` |
| `GlassBackdropCoordinator.kt` | `android-core/.../backdrop/GlassBackdropCoordinator.kt` |
| `BackdropRecorder.kt` | `android-core/.../backdrop/BackdropRecorder.kt` |
| `GlassViewController.kt` | `android-core/.../backdrop/GlassViewController.kt` |
| `LiquidGlassProviderLayout.kt` | `android-core/.../backdrop/LiquidGlassProviderLayout.kt` |
| `LiquidGlassView.kt` | `android-core/.../backdrop/LiquidGlassView.kt` |
| `GlassViewRenderer.kt` | `android-core/.../backdrop/internal/GlassViewRenderer.kt` |
| `ReferenceParityGlassShader.kt` | `android-core/.../core/shader/ReferenceParityGlassShader.kt` |
| `ReferenceBackdropBlurShader.kt` | `android-core/.../core/shader/ReferenceBackdropBlurShader.kt` |
| `GlassFrameScheduler.kt` | `android-core/.../scheduler/GlassFrameScheduler.kt` |
| `GlassEngine.kt` / `GlassMaterial.kt` | `android-core/.../core/GlassEngine.kt` / `GlassMaterial.kt` |
| `GlassSurface.tsx` | `project/react-native-liquid-glass/src/GlassSurface.tsx` |
| `nativeGlassViews.ts` | `project/react-native-liquid-glass/src/nativeGlassViews.ts` |

All `android-core/...` paths expand to `project/react-native-liquid-glass/android-core/src/main/java/com/newhu/liquidglass/`.

Note on scope: **RenderThread has no source in this repository.** The only in-repo facts about it are the hand-off points where a display-list op or a `RenderEffect` is submitted (cited below). Where a claim is framework behaviour rather than repo behaviour it is marked **[framework]**.

---

## 1. Frame sequence

`updateSurface(...)` does **not** call into native rendering. It only republishes a JS registry snapshot; the frame is pulled by a `View.invalidate()` on the consumer. Four actors, one vsync.

### A. JS commit → Fabric prop dispatch
1. `GlassSurface`'s mount effect calls `host.updateSurface(id, entry)` — `GlassSurface.tsx:729`. It only runs when one of the ~30 deps changed — `GlassSurface.tsx:757`.
2. `updateSurface` → `surfaceRegistry.update(id, entry, sameSurface)` — `GlassSurface.tsx:297-299`; `sameSurface` is the field-by-field equality that decides whether the entry is republished — `GlassSurface.tsx:134-146`.
3. `createEntryRegistry.update` → `publish()` rebuilds `snapshot` and notifies listeners — `GlassSurface.tsx:107-110`, `:117-122`.
4. `useSyncExternalStore(registry.subscribe, registry.getSnapshot, …)` wakes `GlassSurfacePortalLayer` — `GlassSurface.tsx:131`, `:355`.
5. React commit → `PortalGlassSurface` — `GlassSurface.tsx:391` → `NativeBackdropSurface` — `:195-227` → `AnimatedCoreGlassSurfaceView` — `:209-224`. Reanimated bypasses step 5 entirely for optics: `useAnimatedProps` writes `interactionProgress`/`interactionPoint*`/`motion*`/`toggleFraction` natively — `GlassSurface.tsx:402-411`.
6. Fabric prop dispatcher → one setter on `ExpoGlassSurfaceCoreView`, e.g. `setBlurRadius` — `ExpoGlassSurfaceCoreView.kt:96`, `setOpticsModel` — `:133-139`, `setContinuous` — `:170`. Each setter is a one-line field write on the controller.

### B. Consumer invalidation (UI thread)
7. Field write → `invalidating(old, new, kind) { field = it }` — `GlassViewController.kt:993-1009`. `kind` selects the dirty reason: `CONSUMER_GEOMETRY` → `:1003`, `OPTICS_DIRTY` → `:1004`, `MATERIAL_DIRTY` → `:1005`.
8. `reportConsumerDirty(reason)` — `GlassViewController.kt:1001-1006`, `:1014` → `backdrop.onConsumerDirty(host, reason)` → `coordinator.markDirty(reason, consumerAlreadyInvalidated = true)` — `ExpoGlassProviderCoreView.kt:298-300`.
9. `markDirty` with `consumerAlreadyInvalidated = true` only sets `consumerRefreshPending` and **does not** call `scheduleFrame()` — `GlassBackdropCoordinator.kt:240-246`, `:247`.
10. `host.invalidate()` — `GlassViewController.kt:1007` → `ViewRootImpl.scheduleTraversals` **[framework]**. This, not `updateSurface`, is what starts the frame.

### C. Provider dirty frame (Choreographer, ANIMATION phase)
11. A provider-side dirty (descendant paint, structure, geometry, revision) reaches `markDirty` with `consumerAlreadyInvalidated = false` and therefore calls `scheduleFrame()` — `GlassBackdropCoordinator.kt:247`, `:426-429`.
12. `GlassFrameScheduler.schedule()` sets `frameScheduled` and `Choreographer.getInstance().postFrameCallback(frameCallback)` — `GlassFrameScheduler.kt:14-20`. `postFrameCallback` without a delay posts to the ANIMATION phase **[framework]**, i.e. before `TRAVERSAL` in the same vsync.
13. Callback → `glassFrameExecuted()` — `GlassFrameScheduler.kt:10` → `runScheduledFrame` — `GlassBackdropCoordinator.kt:431-471`.
14. Three mutually exclusive branches:
    - scroll active (`scrollActive`): `recordPaintOnlyReuse()` then `host.onBackdropScrollReuseFrame()` — `GlassBackdropCoordinator.kt:440-448` → `ExpoGlassProviderCoreView.kt:181-209`.
    - pending source re-record: `host.requestBackdropSourceRecord()` **once** per pending set (`sourceRecordRequestIssued` guard) — `GlassBackdropCoordinator.kt:451-458` → `ExpoGlassProviderCoreView.kt:161-175`, which sets `backdropDirty = true` and calls `postInvalidateOnAnimation()` (`:170-171`). The record itself happens later, in the draw pass.
    - consumer refresh only: `recordPaintOnlyReuse()` + `host.refreshBackdropConsumers()` — `GlassBackdropCoordinator.kt:460-466` → `ExpoGlassProviderCoreView.kt:177-179` → `BackdropRecorder.invalidateConsumers()` (`BackdropRecorder.kt:298-319`, one `postInvalidateOnAnimation` per consumer).

### D. Provider draw pass (UI thread, `TRAVERSAL` → `decorView.draw`)
15. `ExpoGlassProviderCoreView.dispatchDraw` — `:432-449` → `dispatchProviderChildren` — `:451`. `LiquidGlassPerfTelemetry.routeDraw()` fires first — `:459`.
16. No consumers → `super.dispatchDraw(canvas)`, nothing recorded — `:460-465`.
17. `captureMode == "oneShotPassThrough"` → `:466-538` (record + pass-through, see §2/§7).
18. Otherwise (`live` / `static` / `oneShot` / `frozen`) → `:539-568`: `recorder.drawShared(canvas, width, height, shouldRecord, ::dispatchBackdropContent)` — `:546`; inside, the provider subtree is recorded into `contentNode` when needed and the same node is composited with `canvas.drawRenderNode(node)` — `BackdropRecorder.kt:447-464`.
19. The record body is `dispatchBackdropContent` — `ExpoGlassProviderCoreView.kt:571-582`: underlay provider node first (`:575-577`), then `super.dispatchDraw(canvas)` (`:578`).

### E. Consumer draw pass (UI thread, same traversal)
20. `ExpoGlassSurfaceCoreView.onDraw` — `:54-93`. There is **no** `dispatchDraw` override on this class: the glass composites in `onDraw`, i.e. **behind** the surface's RN children **[framework: draw() order]**.
21. Off-screen overhang guard: `canvas.quickReject(-overhang, -overhang, w+overhang, h+overhang)` returns early — `:62-74`; `overhang` = `(shadowRadius*3 + |shadowOffsetY| + highlightWidth + 4) * density` when a shadow exists, else `(highlightWidth + 4) * density` — `:62-68`.
22. `super.onDraw(canvas)` then `glass.draw(canvas)` — `:77-79` (untraced) or `:88-89` (traced, section `Consumer.onDraw`).
23. `GlassViewController.draw` — `:525-606`: size guard (`:526`), `LiquidGlassPerfTelemetry.consumerDraw()` (`:527`), optional `provider.requestCaptureFrame()` when `continuousBackdrop` (`:528`), `buildFrame()` (`:529`).
24. `buildFrame()` — `:608-729`: `relativeToProvider()` (`:618`), `updateMotion(relative)` (`:619`), recorded origins (`:621-622`), ~60 field writes into the single reused `GlassFrame` (`frame`, allocated once at `:64`), and the anchoring subtraction `frame.relativeX = relative[0] - recordedOriginX` (`:724-725`).
25. Shared-blur request: `referenceBlurRequest = SDK>=33 && opticsModel==REFERENCE_PARITY` — `:553-554` → `backdrop.referenceBlurredSourceFor(host, frame.blurRadiusPx)` — `:562` → `ExpoGlassProviderCoreView.kt:236-258` → `recorder.referenceBlurredNode(...)` — `:251`.
26. `providerNode` selection — `:584-589`; tier — `GlassRenderTier.select(...)` `:591` (`GlassRenderTier.kt:43-51`); `canSample` — `:592-593`; `backdropSample()` — `:594`.
27. Tier dispatch — `:596-605`: `renderer.drawEffectGlass(canvas, providerNode!!, frame, useShader = true)` for `SHADER` + API 33 (`:597-598`), `useShader = false` for API 31–32 (`:599-600`), `drawBackdropScrim` for 29–30 (`:601-602`), `drawPlainScrim` otherwise (`:603-604`).

### F. Display-list recording of the glass (UI thread, inside `onDraw`)
28. `GlassViewRenderer.drawEffectGlass` — `:235-313`: `opticalInsets(frame)` (`:241`), layer size (`:242-243`), `glassNode` reuse (`:246`), `translateX = insets.left - frame.relativeX` / `translateY = insets.top - frame.relativeY` (`:247-248`).
29. `mustRecord` = no display list, or a different provider node, or a different layer size, or a different translate — `:249-254`; record = `setPosition` + `beginRecording` + `translate` + `drawRenderNode(providerNode)` + `endRecording` — `:255-263`.
30. Effect construction: `buildShaderEffect` (`:270-272`) → `buildReferenceParityEffect` (`:422-519`) — ~31 `setFloatUniform` calls (`:429-496`), `referenceParityEffect` (`:497-501`), backdrop-blur prep (`:509`, `:522-539`), `RenderEffect.createChainEffect(runtimeEffect, prep)` (`:511-518`).
31. `node.setRenderEffect(effect)` only when the effect identity changed — `:275-278`.
32. `canvas.drawRenderNode(node)` after `translate(-insets.left, -insets.top)` — `:284-290`. **This is the RenderThread hand-off.**
33. Light passes are separate `drawRect` calls with a `RuntimeShader` bound to a `Paint` — `:679-705` (`paint.shader = shader`, `canvas.drawRect(left, top, right, bottom, paint)`).
34. Order of extra passes for `REFERENCE_PARITY`: outer shadow before the composite (`:280-282`), then inner shadow (`:293-295`), press glow (`:296-298`), interactive overlay (`:299-301`), highlight (`:302-304`).

### G. RenderThread / GPU
35. Hand-off points only: `RenderNode.setRenderEffect` (`GlassViewRenderer.kt:276`, `:282` via `drawEffectGlass`; `BackdropRecorder.kt:282` for the shared blur node) and `Canvas.drawRenderNode` (`GlassViewRenderer.kt:289`, `BackdropRecorder.kt:464`).
36. **[framework]** RenderThread replays the consumer's display list; the `DrawRenderNodeOp` for `glassNode` allocates a layer of `layerWidth × layerHeight`, replays the provider node's commands into it, then runs the chained `RenderEffect` (blur prep first, optical shader second — `GlassViewRenderer.kt:511-518`).
37. **[framework]** Each `drawRect` with a `RuntimeShader` becomes an independent Skia draw with its own AGSL pipeline over its clip rect (`GlassViewRenderer.kt:691-704`).
38. Everything in D–F is one UI-thread traversal; G is asynchronous in the same vsync's `syncAndDrawFrame` **[framework]**.

---

### Host adapters (same controller, three wrappers)
- RN provider: `ExpoGlassProviderCoreView` implements `LiquidGlassBackdropSource` + `GlassBackdropCoordinatorHost` directly — `ExpoGlassProviderCoreView.kt:29`, `:139-140`, `:155-159`.
- Plain Android provider: `LiquidGlassProviderLayout` is a `FrameLayout` with the same two interfaces — `LiquidGlassProviderLayout.kt:22-26` — and reuses `BackdropRecorder` verbatim (`:28`), differing only in that it also supports a `GlassScrollSource` for windowed recording — `:128-137`, `:159-186`.
- Plain Android consumer: `LiquidGlassView` is a `FrameLayout` whose every property is a delegation to `controller` and whose four override points are `onAttachedToWindow` / `onDetachedFromWindow` / `dispatchTouchEvent` / `onDraw` — `LiquidGlassView.kt:30-33`, `:79-101`.
- Programmatic host: `GlassEngine` builds the provider/surface pair and applies `GlassMaterial` field-by-field — `GlassEngine.kt:20-33`, `:35-56`, `:98-117`; the material defaults that reach the shader are `GlassMaterial.kt:37-57` (`opticsModel` at `:55`, `sdfScaleLens` at `:56`).

## 2. Recording path

Four recorders, one dispatcher. Only the pass-through branch of `dispatchProviderChildren` uses the byte-costly ones.

### `recordOnly(width, height, drawContent)`
- Call site: `ExpoGlassProviderCoreView.kt:496`, only when `shouldRecord && !recordScrollWindow` in `oneShotPassThrough`.
- Records the **full provider rect** into `contentNode`; `originX = originY = 0` unless `captureBounds != null` — `BackdropRecorder.kt:331-361` (`node.setPosition(0, 0, recordedWidth, recordedHeight)` `:347`, `beginRecording` `:348`, clip+translate only when `bounds != null` `:350-353`, `drawContent(recording)` `:354`).
- Records `dispatchBackdropContent` = underlay node + `super.dispatchDraw` — `ExpoGlassProviderCoreView.kt:571-582`.
- **Does** invalidate every consumer at the end — `BackdropRecorder.kt:367`. The provider relies on this: "recordOnly() already schedules Consumer redraws" — `ExpoGlassProviderCoreView.kt:510`.

### `recordWindow(width, height, captureBounds, drawContent)`
- Call site: `ExpoGlassProviderCoreView.kt:480`, when `recordScrollWindow` = `scrollWindowCapturePending && coordinator.isScrollActive && !coordinator.hasPendingSourceRerecord` — `:468-469`.
- Bounds: `calculateScrollCaptureBounds()` — `:635-651`: union of consumer bounds, then `top - 128dp` margin (`:642`), `bottom + 128dp + 384dp` overscan (`:643`), x forced to `0..width` (`:645-648`).
- Records only that window into `contentNode`, clipped and translated by `-bounds.left/-bounds.top` — `BackdropRecorder.kt:394-405`; origin becomes `bounds.left/top` — `:406-407`; returns `true` only when a non-degenerate window exists — `:386-393`, `:418`.
- **Does not** invalidate consumers; the caller does — `ExpoGlassProviderCoreView.kt:512`.

### `dispatchBackdropContent(canvas)`
- `ExpoGlassProviderCoreView.kt:571-582`. Draws the underlay provider's `contentRenderNode` first (`:575-577`, the `underlayProviderId` theme-backdrop layer), then `super.dispatchDraw(canvas)` (`:578`) — this is the entire RN child tree of the provider.
- Used as the `drawContent` lambda for `recordOnly`, `recordWindow` **and** `drawShared` — `:480`, `:496`, `:546`.

### `dispatchPassThroughScreenTree(canvas)`
- `ExpoGlassProviderCoreView.kt:584-592`. Body is exactly `super.dispatchDraw(canvas)` (`:588`) wrapped in a Perfetto section (`:586`). Nothing is recorded; nothing is retained.

### What invalidates them
- `backdropDirty`: set by `requestBackdropSourceRecord` (`:170-171`); cleared at `:473`; **re-set** at `:504` and `:527` when the record failed or was deferred; also set at `:198` from `onBackdropScrollReuseFrame`.
- `scrollWindowCapturePending` / `scrollWindowCaptureActive`: set `:197-199`, resolved `:500-502`, cleared by `resetScrollWindow()` (`:679-684`) which runs on capture-mode change (`:83`, `:90`, `:98`, `:104`), size change (`:398`), consumer-move during an active window (`:621`), record failure (`:532`), and detach (`:377`). `resetScrollWindow` also `clearConsumerRegions()`s when transitioning (`:196`).
- `oneShotCaptured`: `shouldCapture()` returns `!oneShotCaptured` for `"oneShot"` — `:594-597` — so the second and later frames record nothing. `"oneShotPassThrough"` returns `true` unconditionally — `:601`.
- `sourceRecordCauses` (the coordinator's coalescing set): populated by `requestSourceRerecord` for `SOURCE_STRUCTURE | SOURCE_GEOMETRY | SOURCE_REVISION | INITIAL_CAPTURE` — `GlassBackdropCoordinator.kt:236-239`, `:418-424`; consumed by `sourceRecordCompleted()` — `:254-264`. `shouldRecordSourceNow` = `hasPendingSourceRerecord && !isScrollActive && host.canCaptureBackdrop` — `:222-223`; it feeds `shouldRecord` directly — `ExpoGlassProviderCoreView.kt:540-541`.
- `SOURCE_PAINT` never triggers a re-record: it only increments `paintDirtyPending` and sets `consumerRefreshPending` — `GlassBackdropCoordinator.kt:232-235`; the pending count is drained by `recordPaintOnlyReuse()` without touching the tree — `:473-477`.
- `contentRenderNode?.hasDisplayList()` decides whether anything is sampleable — `ExpoGlassProviderCoreView.kt:214-215`, `BackdropRecorder.kt:130-131`.
- For the non-Expo host, `LiquidGlassProviderLayout` re-records the window when `scroll.contentVersion != recordedContentVersion` — `LiquidGlassProviderLayout.kt:163-165`, `:294-297`.

### Do pass-through drawing and backdrop recording duplicate work?
**Yes, on every record frame in `oneShotPassThrough`.** The provider subtree is traversed twice in the same `dispatchDraw`.

Deciding code (`ExpoGlassProviderCoreView.kt:472-537`):

```
if (shouldRecord && canvas.isHardwareAccelerated && width > 0 && height > 0) {
    ...
    recorder.recordWindow(width, height, bounds) { target ->
        dispatchBackdropContent(target)
    }...
    } else {
        resetScrollWindow()
        recorder.recordOnly(width, height, drawContent = ::dispatchBackdropContent)
```
— `:472-480`, `:494-496`
```
    // Keep the normal RN ScrollView draw path on screen. The Glass
    // consumer samples the separately retained one-shot RenderNode.
    LiquidGlassPerfTelemetry.routeTreeTraversal()
    dispatchPassThroughScreenTree(canvas)
```
— `:533-536`

`dispatchBackdropContent` then traverses the tree a second time (inside the recording Canvas) via `super.dispatchDraw(canvas)` — `:578` — and `dispatchPassThroughScreenTree` traverses it again on the real Canvas — `:588`. Both call `super.dispatchDraw`, i.e. the same `ViewGroup` child walk.

The duplication is visible in telemetry: `routeTreeTraversal()` is called once from the record path (`:515` for `recordOnly`; `BackdropRecorder.kt:409` for `recordWindow`) and once unconditionally from the pass-through path (`:535`), so `routeTreeTraversalCount` advances by 2 per recording frame and by 1 per pure-reuse frame (`:462`, `GlassBackdropCoordinator.kt:446` → `ExpoGlassProviderCoreView.kt:204`).

**[framework]** The second walk does not re-execute `View.onDraw` for children whose display list is already valid in this frame — the record pass flushed them — so the duplicated cost is the `ViewGroup` walk plus one `DrawRenderNodeOp` per child, not a second full paint of every leaf.

Non-duplicating path for comparison: in `live`/`static`, `drawShared` records once and composites the same node — "no second ViewGroup traversal or screen-sized bitmap is created" — `BackdropRecorder.kt:424-431`, `:464`.

`drawRecorded` — `BackdropRecorder.kt:477-550` — has **no call site** in this repository (only a KDoc mention at `:88`); it is dead for the RN provider.

---

## 3. Consumer registration

### Becoming a consumer
1. `GlassViewController.provider` setter: unregisters the old source, registers the new one if `host.isAttachedToWindow`, invalidates — `GlassViewController.kt:120-127`.
2. Native wiring: `ExpoGlassSurfaceCoreView.onAttachedToWindow` → `CoreLiquidGlassRegistry.resolve(providerId, glass)` — `:32` → `glass.onHostAttached()` — `:33` → `provider?.registerConsumer(host)` — `GlassViewController.kt:367-369`.
3. `CoreLiquidGlassRegistry.resolve` sets `controller.provider` when the provider is already registered, **otherwise parks** `(id, WeakReference(controller))` in `waiting` — `CoreLiquidGlassRegistry.kt:36-44`. The parked consumer is resolved when the provider later attaches: `registerProvider` drains `waiting` and assigns `controller.provider = provider` — `:14-23`. `cancelWaiting` removes it on detach — `:46-51`, called from `ExpoGlassSurfaceCoreView.kt:37`.
4. Provider side: `registerConsumer` → `recorder.register(consumer)` + `consumer.addOnLayoutChangeListener(consumerLayoutListener)` + `updateConsumerBounds` + `coordinator.refreshScrollTargets()` + `updateScrollObservation()` + `markDirty(INITIAL_CAPTURE)` when there is no recording yet — `ExpoGlassProviderCoreView.kt:260-268`. Actual list storage is `CopyOnWriteArrayList` — `BackdropRecorder.kt:104`, `:139`.

### Bounds / frame flow to native
- Two independent coordinate sources feed the same consumer:
  - **JS frame** (`GlassSurface.tsx:709-716`): `measureInWindow` on the measure-only view and on the host, then `{x: viewX - hostX, y: viewY - hostY, width, height}`. This positions the `PortalGlassSurface` view; the native side never reads it.
  - **Native bounds** (`ExpoGlassProviderCoreView.kt:605-628`): `getLocationInWindow` on both provider and consumer, `left = consumerLocation[0] - sourceLocation[0]` (`:609`), `top = consumerLocation[1] - sourceLocation[1]` (`:610`), each edge clamped to `0..width` / `0..height` (`:611-616`), stored in `consumerBounds` (`:618`). This is what builds the region RenderNode (§4).
- `onLayoutChangeListener` on every consumer re-runs `updateConsumerBounds` — `:42-44`, `:263`.
- Bounds are pushed into the recorder as crop windows: `updateConsumerRegions` — `:630-633` → `recorder.updateConsumerRegions(consumerBounds, source, width, height)` — `BackdropRecorder.kt:157-215`.
- Movement classification: `requiresCaptureOnConsumerMovement = false` — `ExpoGlassProviderCoreView.kt:217-218` — so `onConsumerGeometryChanged` (`:294-296`) never requests a source re-record via the default `LiquidGlassBackdropSource` body (`BackdropRecorder.kt:69-71`); only the region crop is rebuilt. `GlassViewController.relativeToProvider` calls it only when the provider-relative origin actually changed — `GlassViewController.kt:780-782`.

### Unmount
1. `ExpoGlassSurfaceCoreView.onDetachedFromWindow` → `CoreLiquidGlassRegistry.cancelWaiting(glass)` + `glass.onHostDetached()` — `:36-40`.
2. `onHostDetached` → `provider?.unregisterConsumer(host)` + `resetNativePress()` + `renderer.release()` — `GlassViewController.kt:377-381` (releases 10 `RuntimeShader`s, `glassNode`'s display list and all cached effects — `GlassViewRenderer.kt:186-231`).
3. Provider `unregisterConsumer` — `ExpoGlassProviderCoreView.kt:270-288`: removes listener, drops bounds, `reportProviderGeometry()`, `updateScrollObservation()`, and — **only when it was the last consumer** — `coordinator.cancel(clearSourceDirties = true)`, `recorder.release()` (drops `contentNode`, the blur cache and all region nodes — `BackdropRecorder.kt:552-569`), releases the frozen backdrop, removes provider geometry from telemetry. `captureMode == "static"` keeps the recording (`:278`).

### Offscreen
- Draw-time skip: `quickReject` overhang guard returns before any glass work — `ExpoGlassSurfaceCoreView.kt:62-74`. Nothing is recorded, no `RenderEffect` is submitted, `consumerDrawCount` does not advance.
- Visibility restore: `onWindowVisibilityChanged` re-records when the window becomes visible again — `ExpoGlassProviderCoreView.kt:381-390` → `requestBackdropSourceRecord()`.
- Consumer-side rebind after a window resume: `GlassViewController.onHostBecameVisible()` → `renderer.invalidateHostAttachment()` (nulls `appliedRenderEffect`, `recordedProviderNode`, layer size, translate) + `host.invalidate()` — `GlassViewController.kt:372-375`, `GlassViewRenderer.kt:177-184`.

### List recycling
- The JS registry is keyed by `useId()` — `GlassSurface.tsx:694` — with removals on unmount (`:721`) and when the effect's gate fails (`:725-728`: not enabled, not `backdrop`, inline, or zero-size frame).
- A recycled Fabric view re-applies props; `providerId`'s setter re-resolves only if attached — `ExpoGlassSurfaceCoreView.kt:19-24` — and re-registers through `CoreLiquidGlassRegistry.resolve`.
- Provider-side, a recycled consumer's bounds change lands in `updateConsumerBounds`. During an active scroll window this **discards** the window and forces a re-record (`:620-623`: `resetScrollWindow()` + `clearConsumerRegions()` + `markDirty(SOURCE_GEOMETRY)`); otherwise it rebuilds regions and marks `CONSUMER_GEOMETRY` (`:624-627`).
- Consumer-subtree invalidations are excluded from source dirt: `onDescendantInvalidated` skips `markDirty(SOURCE_PAINT)` when `recorder.isConsumerSubtree(target, this)` — `ExpoGlassProviderCoreView.kt:402-410`, `BackdropRecorder.kt:117-124`.

---

## 4. Blur resource sharing

Entry point: `GlassViewController.draw` requests a provider-shared blur only for `REFERENCE_PARITY` on API 33+ — `GlassViewController.kt:553-554`, `:561-565`; the API-33 gate is repeated in the provider — `ExpoGlassProviderCoreView.kt:244`.

### Cache shape
```kotlin
private data class ReferenceBlurEntry(
    val source: RenderNode,
    val node: RenderNode,
    val width: Int,
    val height: Int,
    val bytes: Long,
)
private val referenceBlurEntries = HashMap<Int, ReferenceBlurEntry>()
```
— `BackdropRecorder.kt:93-101`

**Key: radius only, in raw float bits.** `val key = radiusPx.toBits()` — `BackdropRecorder.kt:248`; the node name embeds the same bits — `:274`. Size and source are carried *inside* the entry and validated on lookup, not keyed.

### Lookup (hit)
```kotlin
val existing = referenceBlurEntries[key]
if (existing != null && existing.source === source && existing.width == width && existing.height == height &&
    existing.node.hasDisplayList()
) {
    LiquidGlassPerfTelemetry.referenceBlurCacheHit()
    if (tracing) LiquidGlassTrace.counter("referenceBlurCacheHit", 1L)
    return existing.node
}
```
— `BackdropRecorder.kt:249-256`

### Insertion
```kotlin
referenceBlurEntries[key] = ReferenceBlurEntry(source, node, width, height, byteCount)
referenceBlurCacheBytes += byteCount
```
— `BackdropRecorder.kt:283-284`

### Eviction / rejection
- Same radius, different source/size/or dead display list → discard + remove + subtract bytes, then rebuild — `BackdropRecorder.kt:258-262`.
- Per-entry bytes = `width * height * 4` — `:264`, `:573`. Rejected if one entry, or the running total, exceeds `64 * 1024 * 1024` — `:265-269`, `:574`. Rejection returns `null` → the consumer falls back to its own per-consumer blur pass.
- `release()` discards all entries and zeroes the byte count — `:559-563`; runs from the provider when the last consumer unregisters (`ExpoGlassProviderCoreView.kt:280`) and on detach (`:376`).

### Answers to the specific questions
- **Per radius?** Yes — exact `radiusPx.toBits()`. Not per dp: two consumers with the same dp radius on the same density produce the same bits and share. An animated radius produces a new key every frame (and, past the 64 MiB budget, a bypass).
- **Per size?** No — size is a *validity condition*, not part of the key (`:250`); a size change evicts the single entry for that radius (`:258-262`).
- **Per source revision?** **No.** `ReferenceBlurEntry` has no revision field (`:93-99`) and no revision is passed in (`:228`). Freshness is structural, not keyed: the node's display list is `drawRenderNode(source)` (`:278`), a reference to the provider's node, so replaying the blur node replays the provider node's *current* commands **[framework: RenderNode references resolve at draw time]**. The `existing.source === source` check only guards against pointing at a *different* node (e.g. a `FrozenBackdrop`).
- **Is one RenderNode shared by multiple consumers?** **Yes.** The same `RenderNode` instance is handed to every consumer whose `radiusPx` bits match (`:255` returns `existing.node`; the wrapper is `LiquidGlassBackdropRenderSource(node, originX, originY)` at `ExpoGlassProviderCoreView.kt:257`). Only one blur node exists per (radius, provider node, size), so N consumers with the same radius produce 1 blur node and 1 blur shader execution — versus N without sharing.
- **Explicit GPU texture / Image cache?** **None.** The only caches in the entire recorder are display-list `RenderNode`s plus `RenderEffect`/`RuntimeShader` objects: `referenceBlurEntries` (`:101`), `consumerRegionNodes` (`:105`), `contentNode` (`:127`). No `HardwareRenderer`, `ImageReader`, `Bitmap`, or `HardwareBuffer` appears in `BackdropRecorder.kt`. `release()` only calls `discardDisplayList()` (`:552-569`). `FrozenBackdrop` is the nearest thing to a frozen texture and is still a full-size `RenderNode` with a `BlurEffect` — `FrozenBackdrop.kt:47-63`.
- **Gate on radius value:** sharing only happens for radii within `0.01f` of `COMMON_REFERENCE_BLUR_DP = floatArrayOf(2f, 8f, 16f)` — `BackdropRecorder.kt:238-240`, `:572`. Any other radius returns `null` (`:240`) and each consumer builds its own `ReferenceBackdropBlurShader` effect — `GlassViewRenderer.kt:522-539` — i.e. N shader executions per frame.
- The blur node itself: `RuntimeShader(ReferenceBackdropBlurShader.SOURCE)`, `RADIUS`/`SIZE` uniforms, `RenderEffect.createRuntimeShaderEffect(shader, CONTENT)`, `RenderNode("LiquidGlassReferenceBackdropBlur-<bits>")`, one `beginRecording` with `drawRenderNode(source)`, then `setRenderEffect(effect)` — `BackdropRecorder.kt:270-282`.

---

## 5. Per-consumer draw cost

Per consumer **instance** (created once, reused every frame) — `GlassViewRenderer.kt`: `glassNode` RenderNode (`:246`), `runtimeShader` (`:347`), `sdfScaleLensShader` (`:744`), `referenceParityShader` (`:424`), `referenceBackdropBlurShader` (`:526`), `referenceHighlightShader` (`:595`), `referencePressGlowShader` (`:656`), `referenceInteractiveOverlayShader` (`:634`), `referenceOuterShadowShader` (`:546`), `referenceInnerShadowShader` (`:567`), `referenceParityEffect` (`:498`), `referenceBackdropBlurEffect` (`:535`), `shaderEffect` (`:402`), `sdfScaleLensEffect` (`:781`), `cachedPrepEffect` (`:803`), `cachedChainEffect` (`:514`). Each is guarded by a null check, so the count is bounded at ~10 `RuntimeShader` + ~5 `RenderEffect` per consumer for the life of the controller, freed in `release()` (`:186-231`).

### Allocations that recur every frame
- `GlassOpticalInsets` data-class instance per `opticalInsets()` call — `GlassViewRenderer.kt:845`, `:855`, `:862` (class: `core/GlassOpticalInsets.kt:3-8`); called once per `drawEffectGlass` — `GlassViewRenderer.kt:241`.
- `PorterDuffXfermode` per highlight pass — `:613-616` — and per press-glow pass — `:669`. Two allocations per consumer per frame while pressed; one while highlighting.
- `LinearGradient` per `drawRim` — `:913-923` — but only in the `!useShader` tiers (`:307-312`), i.e. API 31–32 and the scrim tiers.
- `ColorEffect`/`ColorMatrix` in `buildBackdropPrepEffect` only when the cache key changes — `:802-825`.
- No per-frame allocation for: `GlassFrame` (single instance, `GlassViewController.kt:64`), `Path`/`RectF`/`Paint`s/`packedShapes`/`packedRadii` (`GlassViewRenderer.kt:129-143`), `IntArray`/`FloatArray`/`Matrix` scratch (`GlassViewController.kt:59-63`), `Rect` in `updateConsumerRegions` (one `Rect(clampedCaptureBounds)` **only when a region must be re-recorded** — `BackdropRecorder.kt:192`; the clamp scratch is reused — `:109`, `:176-181`).
- Per-frame uniform uploads (not allocations, but GPU-side state): the parity pass re-sends ~21 uniforms plus 10 `g2Point` pairs every call — `GlassViewRenderer.kt:429-496`; the light passes skip entirely when insets/size/radius are unchanged — `setReferenceGeometry` early return `:712-717`, cache write `:730`.

### Backdrop texture reads per consumer per frame
- Optical pass, no dispersion: **1** `content.eval` per covered pixel — `ReferenceParityGlassShader.kt:355` (inside `sampleToggleCombinedBackdrop`, `:215`), or a solid colour with no read when `TOGGLE_USE_SOLID > 0.5` (`:216-218`).
- Optical pass with dispersion (`chromaticAberration > 0.5`), i.e. `$DISPERSION > 0.5 && |displacement| > 0.001`: **7** `content.eval` per covered pixel — `:330-339` (red/orange/yellow/green/cyan/blue/purple).
- Blur pre-pass (shared node absent, `blurRadiusPx >= 0.5`): **16** taps per pixel — `ReferenceBackdropBlurShader.kt:19-36`, `gaussianDiscTaps(16)` at `:20`, tap offsets scaled by `RADIUS` and clamped to the source size (`:28-31`), gated at `GlassViewRenderer.kt:524`.
- Light passes read **no** backdrop: their source is a `Paint`-bound `RuntimeShader` over a rect (`GlassViewRenderer.kt:699-704`), and their programs are the `SOURCE.substringBefore("float4 sampleToggleCombinedBackdrop")` prefixes — `ReferenceParityGlassShader.kt:382`, `:394`, `:435`, `:452`, `:467` — which strip the `content` sampler declaration (`GlassViewRenderer.kt:707-708`).

### Shader executions per consumer per frame (`REFERENCE_PARITY`, API 33+, all features on)
1. Backdrop blur disc (if no shared blur node) — `GlassViewRenderer.kt:509`, `:522-539`.
2. Optical parity shader over the full layer — `:497-501`, `:289`.
3. Outer shadow (if `outerShadowAlpha > 0`) — `:280-282`, `:542-560`.
4. Inner shadow (if `innerShadowStrength > 0`) — `:293-295`, `:563-588`.
5. Press glow (if profile 0 and `pressAmount > 0.001`) — `:296-298`, `:652-671`.
6. Interactive overlay (if `overlayAlpha` or `blackAlpha` > 0.001; at rest for toggle/slider this is `1 - progress` = 1 — `GlassViewController.kt:697-699`) — `GlassViewRenderer.kt:299-301`, `:622-649`.
7. Highlight (if `highlightAlpha > 0`) — `:302-304`, `:591-619`.

So **3–7 full-quad AGSL executions per consumer per frame**, each of which evaluates `g2Sdf`. `g2Sdf` runs up to 3 `nearestOnBezier` solves (`ReferenceParityGlassShader.kt:173-180`), and each solve is a chord estimate plus a 5-iteration Newton loop that evaluates the cubic and both derivatives per iteration — ~17 Bezier evaluations per solve, ~51 per `g2Sdf` (`:105-119`). The shadow programs call `g2Sdf` **twice** per pixel (`:458`, `:460`; `:473`, `:476`).

Shader choice is not per-consumer tunable at runtime: all consumers get `GlassRenderTier.SHADER` on API 33 — `GlassRenderTier.kt:43-51` — and the JS "balanced" selector deliberately keeps every surface on the same renderer — `GlassSurface.tsx:152-156`.

### Provider-side per-frame cost (not per consumer)
- `drawShared` writes a full-size display list when `shouldRecord` — `BackdropRecorder.kt:447-459`.
- `updateConsumerRegions` re-records one region node per consumer whose clamped rect changed or whose node is dead — `BackdropRecorder.kt:183-201`; unchanged consumers only bump `regionRenderNodeReuse()` — `:188-191`.

---

## 6. Coordinate chain

Five spaces: JS frame → provider-local bounds → region-node/recording origin → consumer-relative → shader layer coords.

1. **JS frame** (portal placement only):
   `const next = { x: viewX - hostX, y: viewY - hostY, width, height }` — `GlassSurface.tsx:709-716`.
2. **Provider-local bounds** (native, the authoritative one):
   ```
   getLocationInWindow(sourceLocation)
   consumer.getLocationInWindow(consumerLocation)
   val left = consumerLocation[0] - sourceLocation[0]
   val top  = consumerLocation[1] - sourceLocation[1]
   val next = Rect(
       left.coerceIn(0, width),
       top.coerceIn(0, height),
       (left + consumer.width).coerceIn(0, width),
       (top + consumer.height).coerceIn(0, height),
   )
   ```
   — `ExpoGlassProviderCoreView.kt:607-616`.
3. **Region recording**: the clamped rect becomes the region node's bounds — `BackdropRecorder.kt:176-181`, `:192-202` — and is stored as `consumerRegionBounds[consumer]` (`:202`).
4. **Recorded origin for that consumer**:
   `recordedOriginXFor = consumerRegionBounds[consumer]?.left ?: originX` — `BackdropRecorder.kt:219`;
   `recordedOriginYFor = consumerRegionBounds[consumer]?.top ?: originY` — `:220`.
   Provider override for X — `ExpoGlassProviderCoreView.kt:229`; **scroll-aware override for Y**:
   ```
   if (!scrollWindowCaptureActive) return recorder.recordedOriginYFor(consumer)
   return recorder.originY - (currentVerticalScrollOffsetY() - recordedScrollOffsetY)
   ```
   — `ExpoGlassProviderCoreView.kt:231-234`.
5. **Consumer position in provider space**:
   ```
   relativePosition[0] = (locationSelf[0] - locationProvider[0]).toFloat()
   relativePosition[1] = (locationSelf[1] - locationProvider[1]).toFloat()
   ```
   — `GlassViewController.kt:778-779`, with `locationProvider` from `backdrop.sourceView.getLocationInWindow(locationProvider)` — `:777` — and `locationSelf` from a transform-free layout origin:
   ```
   parentToWindow.reset()
   parent.transformMatrixToGlobal(parentToWindow)
   layoutOriginInWindow[0] = (view.left - parent.scrollX).toFloat()
   layoutOriginInWindow[1] = (view.top  - parent.scrollY).toFloat()
   parentToWindow.mapPoints(layoutOriginInWindow)
   ```
   — `GlassViewController.kt:792-798`. Deliberately ignores the host's own press `scaleX/translationX` (comment `:772-774`); the shader reconstructs it via `LAYER_SCALE`/`LAYER_TRANSLATION` (`ReferenceParityGlassShader.kt:284-291`, `:322`).
6. **Consumer-relative frame coordinates**:
   `frame.relativeX = relative[0] - recordedOriginX` and `frame.relativeY = relative[1] - recordedOriginY` — `GlassViewController.kt:724-725`, with the origins captured at `:621-622` via `backdrop?.recordedOriginXFor(host)`.
7. **Re-anchoring when the shared blur node is used**:
   `frame.relativeX = relative[0] - sharedBlurredSource.originX`, `frame.relativeY = relative[1] - sharedBlurredSource.originY`, `frame.backdropAlreadyBlurred = true` — `GlassViewController.kt:570-573`.
8. **Re-anchoring on the full provider node** (extended optics: toggle/slider, content scale, sample offset):
   `frame.relativeX = relative[0] - (backdrop?.recordedOriginX ?: 0)` — `GlassViewController.kt:579-583`.
9. **Into the layer**: `translateX = insets.left - frame.relativeX`, `translateY = insets.top - frame.relativeY` — `GlassViewRenderer.kt:247-248` — then
   `recording.translate(translateX, translateY); recording.drawRenderNode(providerNode)` — `:259-260`.
   Net effect: provider point `(relativeX, relativeY)` lands at layer-local `(insets.left, insets.top)`.
10. **Into shader space**: `local = fragCoord - ORIGIN - halfSize` — `ReferenceParityGlassShader.kt:283` — with `ORIGIN = (insets.left, insets.top)` uploaded at `GlassViewRenderer.kt:430`, and
    ```
    float2 shapeCenter  = $ORIGIN + halfSize;
    float2 sampleCenter = $ORIGIN + halfSize + $LAYER_TRANSLATION;
    float2 layerSampleCoord = sampleCenter + (fragCoord - shapeCenter + offset) * layerScale;
    float2 refractedSampleCoord = mapContentCoord(layerSampleCoord, sampleCenter, contentScale) + $CONTENT_OFFSET;
    ```
    — `ReferenceParityGlassShader.kt:290-291`, `:322-323`. `fragCoord` is layer-local; `sampleCenter` reconstructs provider space.

Optical padding is applied in the same units: `opticalInsets` = `blurRadiusPx*3 + |refractionAmountPx| + (highlightWidthPx + 2) + (outerShadowRadiusPx*3 + |outerShadowOffsetYPx|)` per side, plus any `contentOffset` extension on the side it points to — `GlassViewRenderer.kt:836-850`; the `HEIGHT_FIELD` variant is `blurRadiusPx*2 + |refractionAmountPx| + |bodyRefractionAmountPx| + 4` — `:852-856`.

### Where the scroll offset enters
Three provider-side sites, one consumer-side site.

1. **Anchor drift** (the main one): `recordedOriginY = recorder.originY - (currentVerticalScrollOffsetY() - recordedScrollOffsetY)` — `ExpoGlassProviderCoreView.kt:233`. As the scroll view scrolls down, the anchor moves *up* by the delta, so `relative[1] - recordedOriginY` grows and step 10 samples lower inside the retained window.
2. **Shared blur node origin** — same expression — `ExpoGlassProviderCoreView.kt:252-256`.
3. **Window re-record decision**: `deltaY = scrollOffsetY - recordedScrollOffsetY` (`:657`), then per consumer `sampleTop = consumer.top + deltaY - bounds.top - margin` and `sampleBottom = consumer.bottom + deltaY - bounds.top + margin`; if either falls outside `0..bounds.height()` the window must be re-recorded — `:659-663`. `margin = 128dp` — `:658`. `recordedScrollOffsetY` is stamped at record time — `:485`.
4. **Consumer side, inline only**: `(view.left - parent.scrollX)` / `(view.top - parent.scrollY)` in `locationInWindowWithoutHostTransform` — `GlassViewController.kt:794-795`. For portal consumers the parent is a full-screen `absoluteFill` layer (`GlassSurface.tsx:359`) so `scrollX/scrollY` are 0; for inline consumers nested in a `ScrollView` this is the live `scrollY`.

Caveat worth recording: `currentVerticalScrollOffsetY()` = `findVerticalScrollView(this)?.scrollY` — `ExpoGlassProviderCoreView.kt:667` — and `findVerticalScrollView` is a depth-first search for the **first** `ScrollView` descendant, skipping `this` — `:669-677`. With several scroll views under one provider, the offset that drives the anchor is whichever the DFS reaches first, not necessarily the one that scrolled. The coordinator's own scroll target set is separate and does track multiple views — `GlassBackdropCoordinator.kt:503-510`, `:515-531`.

---

## 7. Portal vs inline

### Portal (default for `backdrop` + route-scene or theme-backdrop sampling)
- JS: the source-tree element becomes a **measure-only** view — `styles.measureOnly` — that still renders `children`, with `onLayout` → `measure()` — `GlassSurface.tsx:807-819`, `:698-719`.
- Optics are drawn by a **different** React element, `PortalGlassSurface`, inside `GlassSurfacePortalLayer` — `GlassSurface.tsx:344`, `:354-371` — wrapped in a `pointerEvents="none"` `absoluteFill` view (`:359`) with the comment "Portal consumers only render optics; source-tree controls own all hit targets" (`:360`).
- Draw order: the portal layer is a sibling emitted **after** the capture-source provider (`:331-338` provider vs `:344` portal layer), so the provider has already recorded/recorded-and-composited its `contentNode` before any consumer samples it.
- Native: a separate `ExpoGlassSurfaceCoreView` whose `providerId` is `entry.samplingProviderId` (`GlassSurface.tsx:364`, `:733-735`) — resolved through `CoreLiquidGlassRegistry` (`ExpoGlassSurfaceCoreView.kt:19-24`, `:32`).
- Draw path: provider `dispatchDraw` (§1 D) → consumer `onDraw` (§1 E) → `renderer.drawEffectGlass` → `canvas.drawRenderNode(glassNode)` where `glassNode` replays the provider's node or that consumer's region node — `BackdropRecorder.kt:217-218`, `ExpoGlassProviderCoreView.kt:226-227`.
- Why it must be a sibling: a route-scene consumer cannot live inside the tree it samples — "Keep its consumers outside that source tree or the RenderNode can sample itself recursively" — `GlassSurface.tsx:685-690`.

### Inline
- Selected when `inlineBackdrop` (prop) or `host.inlineBackdropByDefault` is set, **and** the sampling source is not the enclosing route-scene capture — `GlassSurface.tsx:689-690`.
- Renders `InlineBackdropSurface` in place, inside the provider subtree — `GlassSurface.tsx:778-805`.
- Same native class (`NativeBackdropSurface` → `AnimatedCoreGlassSurfaceView`), but the consumer view is a descendant of the provider being recorded, so `dispatchBackdropContent`'s `super.dispatchDraw` (`ExpoGlassProviderCoreView.kt:578`) records the glass view's own display list into the backdrop node; the glass then paints over it in its own `onDraw`.
- `intrinsicInlineBackdrop` only changes layout of the child content — `GlassSurface.tsx:797`.
- `LocalGlassSurface` (third mode) is the no-native-provider fallback — `GlassSurface.tsx:763-776`.

### `oneShotPassThrough`
- Declared as a capture mode in the prop surface — `ExpoGlassCoreModule.kt:21`, `nativeGlassViews.ts:10`; selected by the route capture source — `GlassSurface.tsx:186` (`captureMode="oneShotPassThrough"`, Android + core engine only).
- Semantics: keep the RN tree on the normal native draw path **and** retain a separate one-shot `RenderNode` for sampling.
  - `shouldCapture()` is always `true` for this mode — `ExpoGlassProviderCoreView.kt:601` — with the comment at `:597-600` that structure/geometry/revision dirt re-records while ordinary descendant paint stays paint-only.
  - Draw: record (`recordWindow` for a scroll window, else `recordOnly`) — `:472-498` — then unconditionally `dispatchPassThroughScreenTree(canvas)` — `:536`.
  - The record is a *retained* node, not the on-screen one: `recorder.recordOnly(width, height, drawContent = ::dispatchBackdropContent)` — `:496`.
- Scroll behaviour: `onBackdropScrollReuseFrame` only re-records when `shouldRecordScrollWindow(scrollOffsetY)` says the sampling window is exhausted; otherwise it just invalidates consumers — `:193-205`, decision at `:653-665`.
- Persistence rules: imperative `setCaptureMode` refuses to leave pass-through — `:313-316` (with the intent comment `:310-312`); `prepareFrozenBackdropImperatively` refuses — `:324-329`; the coordinator still runs (`updateScrollObservation` includes this mode — `:694-698`).
- Contrast with `oneShot`: `shouldCapture()` = `!oneShotCaptured` — `:594-597` — so after the first record the provider draws normally through `drawShared` (`:546`) and never re-records.
- Contrast with `frozen`: `frozenBackdrop` replaces `contentRenderNode` — `:211-212` — with a full-size blur-topped `RenderNode` (`FrozenBackdrop.kt:47-63`), and `registerConsumer` skips `INITIAL_CAPTURE` in this mode — `:267`.

---

## 8. Telemetry

Two independent instruments, both gated.

### `LiquidGlassPerfTelemetry`
- Global `@Volatile enabled`; every recorder is `if (enabled)` — `LiquidGlassPerfTelemetry.kt:13-15`, `:129-131`, and each `fun` e.g. `:139-143`, `:455-471`.
- Enabled only for a debuggable APK: `appContext.currentActivity.applicationInfo.flags and FLAG_DEBUGGABLE != 0` and the requested flag — `ExpoGlassCoreModule.kt:88-96`. The same call also starts/stops `EffectiveScrollFpsProbe` and pushes the display refresh rate — `:97-104`.
- What it counts: dirty reasons (`GlassBackdropCoordinator.kt:230` → `LiquidGlassPerfTelemetry.kt:391-417`), capture volume and pixel area (`:144-160`), route draw / tree traversal / node record / node reuse (`:165-177`), region node record and reuse (`:180-185`), screen composites (`:186`), consumer draws (`:164`), effect builds (`:470`), geometry lookups (`:471`), glass frames scheduled/executed (`:455-456`), consumer invalidations (`:457`), settle captures (`:449-454`, `:458`), frozen snapshot outcome (`:459-461`), shared-blur cache record/hit/bypass/pixels (`:462-468`), backdrop samples (`:469`), scroll events and touch/offset intervals (`:190-353`).
- Read path: `AsyncFunction("getPerformanceStats")` returns `LiquidGlassPerfTelemetry.snapshot() + EffectiveScrollFpsProbe.snapshot()` — `ExpoGlassCoreModule.kt:109-111`. JS wrapper: `performanceTelemetry.ts`.
- **It emits no logcat lines.** `snapshot()` (`:484-674`) is the only reader; the counters are also mirrored into Perfetto `Trace.setCounter` only along the scroll paths — `:276-281`, `:304`, `:333`, `:366-370`.

Snapshot keys that measure per-frame cost (aggregate block `:502-552`, per-provider block `:553-575`, scroll blocks `:576-652`, dirty totals `:653-672`):

| ratio | keys | reads |
|---|---|---|
| consumers drawn per provider frame | `consumerDrawCount / uiFrameCount` | `:513`, `:516` |
| effects rebuilt per consumer draw | `effectBuildCount / consumerDrawCount` | `:514`, `:513` |
| provider tree walks per frame (duplication detector) | `routeTreeTraversalCount / uiFrameCount` | `:518` |
| source recordings per frame | `routeRenderNodeRecordCount / uiFrameCount` | `:519` |
| recording-vs-reuse | `routeRenderNodeRecordCount` vs `sourceRenderNodeReuseCount` | `:519`, `:521` |
| region rebuild vs reuse | `regionRenderNodeRecordCount` vs `regionRenderNodeReuseCount` | `:524-525` |
| region pixels re-recorded | `regionRenderNodeRecordedPixelCount` | `:526` |
| shared-blur effectiveness | `referenceBlurCacheHitCount` vs `referenceBlurCacheRecordCount + referenceBlurCacheBypassCount` | `:543-545` |
| consumers that actually sampled | `backdropSampleCount / consumerDrawCount` | `:547`, `:513` |
| coordinator coalescing | `glassFrameScheduledCount` vs `glassFrameExecutedCount` | `:536-537` |
| scroll frames that avoided a re-record | `scrollWindowReuseFrameCount` | `:530` |
| scroll-window re-records | `scrollWindowRefreshCount`, `sourceWindowRecordedPixelCount` | `:527-528` |
| geometry lookups (expects 2 per consumer draw) | `geometryLookupCount` | `:515`; the two calls are `GlassViewController.kt:771`, `:776` |
| captured area per capture | `backdropCaptureCount`, `backdropCapturedPixelCount` | `:508-509` |
| paint dirt suppressed into reuse | `sourceRerecordAvoided` (dirty totals) | `:663`; incremented at `:421-425`, `GlassBackdropCoordinator.kt:473-477` |
| which dirty reason drove re-records | `provider.<id>.sourceRerecordBy{Structure,Geometry,Revision,InitialCapture}`, `sourceRerecordExecuted` | `:567-571` |
| per-consumer union coverage | `activeConsumerCount`, `totalConsumerPixelArea`, `unionBoundingRectArea`, `unionBoundingRectPercent` | `:548-551` |

Note `uiFrameCount` and `routeDispatchCount` are the same counter — both map to `routeDraws` — `:516-517`.

### `EffectiveScrollFpsProbe`
Independent of glass consumers — "It deliberately runs independently of Glass consumers" — `EffectiveScrollFpsProbe.kt:26-30`.

- Sampling sources: Choreographer frame callback (`:153-159`, `:532-621`), root `OnDrawListener` (`:161-163`, `:721-767`), `Window.OnFrameMetricsAvailableListener` (`:170-172`, `:770-816`), root `OnScrollChangedListener` (`:166-168`, `:623-657`), touch events (`:238-305`), and post-`ACTION_UP` `OverScroller` state read reflectively from `mScroller` (`:659-674`, `:676-703`, `:705-719`).
- What it produces per target: offset-change cadence, not frame rate. `effectiveScrollFps = fps(updateIntervalCount, activeDurationNs)` — `:364`, `:953-954` — where the numerator counts **intervals between scrollY changes** (`:570-580`), and `activeDurationNs` accumulates the same intervals (`:577`). Alongside it: `dragContentFps` (`:391`), `postTouchContentFps` (`:395`), `nativeScrollEventFps` (`:413`), `touchMoveDispatchFps` (`:404`), `drawEffectiveFps` (`:456`), `windowFrameEffectiveFps` (`:465`), interval percentiles P50/P90/P95/P99 (`:448-451`), `maxContentStallMs` (`:452`), one-vsync-cadence ratio (`:442`, limit computed at `:374-378`), and dropped-callback count (`:344`).
- Snapshot keys: `effectiveScrollProbe.*` (`:330-348`) and `effectiveScrollProbe.target<N>.*` (`:354-470`).

### Exact adb / trace handles
- **logcat tag `LiquidGlassPerf`** — `EffectiveScrollFpsProbe.kt:32` — one line per target per snapshot, formatted at `:471-475`:
  ```
  adb logcat -s LiquidGlassPerf:I
  adb logcat | grep '\[EFFECTIVE_SCROLL_FPS\]'
  ```
  Fields: `page=`, `target=`, `contentFPS=`, `drawFPS=`, `changed=`, `duplicate=`, `p95Ms=`, `maxStallMs=`.
- **logcat tag `GlassSampleAudit`** — `GlassViewController.kt:540-551` — one line per consumer controller, emitted the first time an extended-reference consumer draws with a live recording; carries `host=`, `provider=`, `recording=`, `origin=`, `frame=`, `size=`, `contentScale=`, `layerScale=`, `hostScale=`, `pressAmount=`, `progress=`, `offsetPx=`, `region=`, `full=`:
  ```
  adb logcat -s GlassSampleAudit:I
  ```
- **Perfetto / atrace** — only while `Trace.isEnabled()` — `LiquidGlassTrace.kt:8`:
  ```
  adb shell atrace -t 5 -a '*NewHuGlass*' wm gfx view
  ```
  Sections (prefix `NewHuGlass#`, `LiquidGlassTrace.kt:11`): `Provider.dispatchDraw` (`ExpoGlassProviderCoreView.kt:438`), `Provider.recordWindowAndDispatchTree` (`:477`), `Provider.captureTreeTraversal` (`:573`), `Provider.screenTreeTraversal` (`:586`), `Consumer.onDraw` (`ExpoGlassSurfaceCoreView.kt:81`), `BackdropRecorder.recordOnly` (`BackdropRecorder.kt:329`), `BackdropRecorder.recordWindow` (`:384`), `BackdropRecorder.referenceBlurredNode` (`:230`), `BackdropRecorder.updateConsumerRegions` (`:164`), `BackdropRecorder.invalidateConsumers` (`:304`), `Coordinator.markDirty.<reason>` (`GlassBackdropCoordinator.kt:228`), `Coordinator.onScrollMoved` (`:280`), `Coordinator.onScrollChanged` (`:130`), `Coordinator.runScheduledFrame` (`:433`), `Coordinator.settle` (`:110`), `Provider.onBackdropScrollReuseFrame` (`ExpoGlassProviderCoreView.kt:183`), `Provider.imperativeCaptureMode` (`:304`).
  Counters (prefix `NewHuGlass.`, `LiquidGlassTrace.kt:19`): `referenceBlurCache{Hit,Record,Bypass,BypassBytes,Bytes,Entries}` (`BackdropRecorder.kt:233-289`), `<provider>.recordWindowElapsedNs` (`ExpoGlassProviderCoreView.kt:490`), `<provider>.drawPath` (`:461`, `:467`, `:539`), `regionNodeCount` / `regionRecordedPixels` (`BackdropRecorder.kt:208-209`), `recordOnlyConsumerInvalidateCount` (`:364`), `consumerInvalidateCount` (`:306`), `<provider>.{frameTimeNs,frameScrollMoved,frameScrollY,frameScrollX}` (`GlassBackdropCoordinator.kt:94-100`), `<provider>.vto*` (`:200-210`).
  Scroll-side trace counters: `NewHu.Scroll.<id>.{X,Y}` (`LiquidGlassPerfTelemetry.kt:276-277`), `NewHu.ScrollView.<id>.<view>.{X,Y}` (`:280-281`), `NewHu.ScrollFrame.<id>.changed` (`:304`), `NewHu.ScrollFrameView.<id>.<view>.changed` (`:333`), `NewHu.ScrollTouch.<id>.<view>.{action,eventTimeMs,dispatchUptimeMs,x,y}` (`:366-370`), `NewHu.EffectiveScroll.<page>.<target>.{offsetY,deltaY,changed,nativeOffsetY,nativeScrollEventNs,touchEventNs,touchX,touchY,scrollerCurrentY,scrollerFinalY,scrollerFinished,viewScrollY}` (`EffectiveScrollFpsProbe.kt:281-283`, `:606-608`, `:652-653`, `:698-701`).
- **There is no `dumpsys` service for these counters.** Neither `LiquidGlassPerfTelemetry` nor `EffectiveScrollFpsProbe` registers a binder, `ContentProvider`, or `dump()` hook; `getPerformanceStats` (`ExpoGlassCoreModule.kt:109-111`) is the only reader outside the two logcat tags and the trace counters. `adb shell dumpsys gfxinfo <pkg> framestats` and FrameTimeline remain the only adb-side frame-timing sources, and they measure the whole window, not the glass **[framework]**.

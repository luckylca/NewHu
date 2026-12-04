# Design system preview

`/dev/design-system` is the Liquid Glass package's consumer gallery. The page
imports controls, primitives, theme and page templates from the public
`@luckylca/react-native-liquid-glass` entry point, independently of the application's
selected UI family. Product routes continue to use `src/ui`; the diagnostic
exception is described in `component-repositories.md`.

The gallery uses the library's `SettingsPage`, including its floating
`TopAppBar` and section list. Application code supplies example state and layout
only. State stays above recycled sections. The preview offers buttons and FABs,
switches, checkbox, segmented control, slider and progress, two/three-item
navigation, input/search, card/list, anchored menu, number wheel, dialog,
bottom sheet, Toast and Snackbar. Dialog actions use the public `DialogAction`.
The former inline `GlassTabBar` experiment and locally implemented control
animations are no longer used in the gallery.

The gallery defaults to a solid canvas for legibility, and retains the fixed
fixture and split backgrounds as selectable scenes. Its controls use the
ordinary theme tint. It has no preview-only renderer tuning or list parameters.
The public `ReferenceTabBar` chooses a stable theme backdrop when mounted inside
a captured route; otherwise its private accent source could sample the ancestor
that contains itself, creating a cyclic Android RenderNode graph. Floating
navigation continues to pass its sibling route source explicitly, retaining
dynamic content sampling. This default is owned by the component library.
Anchored menus also measure their natural content height in the library, so a
trigger near the bottom opens upward and oversized menus remain scrollable.

## Reference stages

`?reference=<key>` remains the deterministic optical fixture harness. Those
stages intentionally position samples and pin optical parameters; they are not
an alternate set of product controls. The chrome and live controls use the public
package. Existing backgrounds, optical insets and clean-capture geometry remain
available, including the following query parameters:

- `dark=0|1`
- `background=fixture|split|solid` (the reference-stage default is `fixture`)
- `quality=high|balanced|fallback`
- `chrome=0` to hide diagnostic controls
- `y=<dp>` for the initial offset
- `dialog=1` to open the gallery dialog at entry

Opening a reference stage from the gallery carries its theme, background and
quality. Back navigation returns to the existing gallery instance.

## Validation

Run `npm run check` and `git diff --check`. Build the arm64 Release using
`npm run android:release:arm64` (on Windows, invoke the equivalent `gradlew.bat`
arguments documented in `package.json`). Component changes must also build and
pack independently; the separate example must typecheck against the tarball.

On device, traverse all sections, switch light/dark, long-press and drag the
switch, select and hold both ends of the tab bar, edit an input, select a menu
item, move the number wheel, and open/cancel each overlay. Confirm cancellation
retains the gallery and reference-stage Back returns to it. Check screenshots
as well as process survival: UI callbacks alone do not establish visual fidelity.
Store APK hashes, source hashes, screenshots and logs in ignored `.perf-runs/`.
These interaction checks do not measure display FPS.

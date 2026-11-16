# Component repository layout

## Ownership and local Git repositories

This migration preserves the current V1 app behavior and checkpoints the original worktree. No code is published to GitHub.

| Repository | Working directory | Responsibility |
|---|---|---|
| NewHu | `NewHu/` | Business routes, data, native app integration, the UI adapter layer, app-level diagnostics |
| Hyper UI | `NewHu/project/react-native-hyper-ui/` | `react-native-hyper-ui`: the HyperOS visual language, complete and standalone |
| Liquid Glass | `NewHu/project/react-native-liquid-glass/` | `@newhu/react-native-liquid-glass`: the Liquid Glass visual language — controls, theme, motion — plus the optical renderer |

Each component is a real separate Git repository with its own .git/ directory inside its package directory. NewHu tracks only a gitlink, not the component files. NewHu continues to resolve both packages through local `file:project/...` dependencies. No extra local bare origin or duplicated working directory is needed.

**Local portability:** both component repositories are currently local-only and have no configured origin. The URLs in .gitmodules refer to the original working repositories on this Mac, allowing another local checkout to initialize its pins from those repositories. For a local checkout at another location, use `COMPONENT_SOURCE_ROOT=/path/to/existing/NewHu bash scripts/init-components.sh`. Before sharing or cloning on another machine, configure actual hosted Git remotes, publish the required component commits and replace the local URLs in .gitmodules. Do not remove the original component .git/ directories; they hold the authoritative component histories. Git may relocate embedded submodule metadata into the parent .git/modules during submodule operations such as absorbgitdirs; this is standard Git behavior, not a duplicate repo.

## Setup

```sh
cd NewHu
bash scripts/init-components.sh
npm ci
npm run check
```

NewHu postinstall applies the Glass-owned legacy patch stack and builds Glass before Hyper UI.

## Dependency direction

The two component packages are peers. Neither imports the other, and neither
imports application code. NewHu is a **consumer only**: it selects one package at
run time through `src/ui/` and implements no visual language itself.

```
NewHu ──> src/ui/ (adapter) ──┬──> react-native-hyper-ui
                              └──> @newhu/react-native-liquid-glass
```

Rules that keep the graph acyclic:

- `react-native-hyper-ui` must never depend on, import, or re-export
  `@newhu/react-native-liquid-glass`, and vice versa. Each package's
  `tests/independence.test.ts` enforces this by scanning its own source and
  manifest.
- There is no third shared framework package. Shared *pure* logic (a spring
  equation, a floating-label state machine, a badge palette) is duplicated per
  package by design; a shared package would recreate the coupling this
  separation removes.
- A future visual language (for example a real ColorOS) becomes a third
  independent package plus one adapter file in `src/ui/adapters/`. It must not be
  added to either existing package.

### Mounting is registry-driven, and scope identity is stable

Both hosts iterate `uiAdapters`, the registry's family list, instead of naming
families: `AppUIHost` nests one provider per family and `AppBackground` nests one
material scope per family, moving an `active` flag between them.

That is a correctness requirement, not tidiness. React destroys any subtree whose
element type changes at a position, so resolving `uiRegistry[family].Scope` at the
route level changed the element type there and tore down the entire route — and
rebuilt the native recorder — on every family switch. Measured with a temporary
mount probe before the fix: `route-content unmount hyperos` immediately followed
by `route-content mount liquidGlass`, four lines per switch. After the fix, zero
remounts across six switches.

An inactive scope publishes nothing and records nothing. Its cost is a
passthrough component, and the window still has exactly one recorder. Consequence
worth knowing: with HyperOS active, `dumpsys activity top` reports **zero**
`ExpoGlassProviderCoreView` nodes, so there is no idle root-level recording.

### Painting a backdrop is not recording one

The two are separate concerns and conflating them caused a regression. Recording a
scene for refraction is a Liquid Glass capability; painting the scene the user
chose is an application concern. `ThemeBackdrop` used to be mounted only inside
the glass adapter, so a user wallpaper was invisible under HyperOS. The HyperOS
scope now paints the backdrop as a static layer and records nothing.

`src/ui/` is the only application code allowed to know both packages:

| File | Role |
|---|---|
| `src/ui/types.ts` | The application's own UI contract. No library types leak through it. |
| `src/ui/registry.ts` | Family → adapter map, frozen at module scope. |
| `src/ui/themeFamilies.ts` | Pure: which families exist, and how an unknown persisted value normalises. |
| `src/ui/adapters/hyperos.tsx` | Maps the contract onto `react-native-hyper-ui`. |
| `src/ui/adapters/liquidGlass.tsx` | Maps the contract onto the Liquid Glass package. |
| `src/ui/AppUIHost.tsx` | Mounts exactly one adapter's provider + material scope. |
| `src/ui/components.tsx`, `widgets.tsx` | Stable app-level entry points; read the active set from context. |
| `src/ui/previewThemes.ts` | Theme-picker tokens for *all* families at once (the one screen that must draw several). |

Business code imports from `@/src/ui` and nowhere else. It must not import a
package name directly, and it must not reach into a package's `src/` directory.
TypeScript `paths` aliases for the two packages were removed so that resolution
goes through the real package entry points.

Two groups of code legitimately need more than the contract:

- **The adapter layer itself** (`src/ui/adapters/`, `src/ui/previewThemes.ts`).
  Mapping the contract onto each library is its entire job, so it is the only
  application code that imports both packages.
- **Engine test benches** (`app/dev/*`, `src/dev/design-system/*`). These exist to
  exercise the renderer directly — reference parity, pass on/off isolation,
  benchmarks — and importing the package is the point. They are internal
  diagnostics, not product screens, and no shipped route depends on them.

Capabilities that started in product screens were moved behind the adapter rather
than left as direct imports: route-transition capture (`optical.route`),
renderer diagnostics (`diagnostics`), the floating overlay layer (`Overlay`) and
the theme-picker preview kit (`preview`). A page that asks "does this family have
an optical engine?" reads the capability and skips the work; it never learns
which package is mounted. Library code stays in src; lib output is generated and ignored. If editing a component source, rebuild with `npm run components:build`. Metro continues consuming the React Native source exports. The Expo plugin still links Android Core from the same path.

## Developing a component

```sh
cd NewHu/project/react-native-liquid-glass
git switch main
git switch -c feature/my-renderer-change
# edit src/ or android-core/; run independent tests and native demo
npm run typecheck
npm test
cd example/android-native
./gradlew :liquidglass-core:assembleDebug :app:assembleDebug
```

The native demo wrapper and Gradle settings are self-contained; no NewHu application or Expo is required for the native demo. To benchmark the intended device, set ADB_SERIAL explicitly. For JS development, use the consuming NewHu root npm installation or install standalone dependencies in the library. Hyper UI can resolve the private Glass peer from its sibling checkout using `npm install --no-save --package-lock=false ../react-native-liquid-glass`.

Commit changes in the component repository, then explicitly update NewHu's pinned commit with `git add project/react-native-liquid-glass` and commit at NewHu root. Review and merge changes within the component repository before changing the application's pins. If a hosted origin is configured later, publish the referenced component commit before sharing the app pin.

## Branches and archived research

- NewHu `refactor/component-repositories`: migrated app branch; original `master` unchanged.
- NewHu `archive/pre-component-repositories`: exact pre-migration checkpoint `d2f14596268046734e006aea66bf2b08fafa8379`, including all previously uncommitted changes.
- NewHu `work/liquid-glass-reference-parity` and `work/liquid-glass-rebuild`: original historical branches, retained.
- Liquid Glass `main`: extracted V1 history; `feature/renderer-v2`: extracted V2 native history, original compatibility adapter in compat/, research handoff in docs/.
- Hyper UI `main`: extracted current UI history; `feature/renderer-v2-integration`: extracted V2 integration history.

V2 is paused, not promoted to production. Its original package identifiers and legacy integration are preserved on research branches; before resuming, converge on the stable package API and build an isolated Expo host/demo rather than duplicating the NewHu app. Original full integration screens/scripts remain recoverable from NewHu's historical V2 branch.

## Historical data

Historical raw experiment captures, compressed archives, redundant Git bundles and the former rebuild working directory have been removed. Keep only useful conclusions in tracked engineering documentation and source changes in the existing Git histories. The fixed reference checkout can be reconstructed from the pinned commit described in Glass THIRD_PARTY_NOTICES.md. Do not accumulate backup directories or experiment archives for paused work.

## Validation

- Component unit tests run in their own repositories via `npm run components:check` from the app root. Each package also builds and packs entirely on its own, in a clean checkout with only its own dependencies: `npm ci`, `npm run build`, `npm run typecheck`, `npm test`, `npm pack`.
- Library typecheck covers library source only. Each `example/` demo is a separate project that consumes the packed tarball, with its own `tsconfig.json` and its own `npm run typecheck`. Folding the demo into the library config made a clean library typecheck fail on an unresolvable self-import, and it would have hidden the fact that the demo installs the library the way a real consumer does.
- `npm run check` runs component checks, app typecheck/lint/unit tests and performance gates.
- Device visual/performance changes need the existing real-device acceptance process. Repository migration itself does not claim a visual or performance improvement.

### Migration acceptance (2026-11-16)

- Both original extracted source trees matched the checkpoint's subtree hashes before refactoring the build interfaces.
- npm ci installed the app dependencies and generated both package exports. Legacy native patches applied successfully.
- npm run check passed: 3 Glass tests, 5 Hyper UI tests, 157 app tests, 10 Python gates; TypeScript passed, ESLint completed without errors.
- A fresh superproject checkout initialized the two pinned local submodules successfully. App imports resolve to the actual local component directories.
- A clean standalone Glass clone under /tmp built :liquidglass-core:assembleDebug and :app:assembleDebug without NewHu or RN dependencies (2.8 MB APK). The temporary clone/build was removed.
- Expo Android autolinking resolved the extracted native module. Android JS export bundled 2,884 modules successfully. Temporary export was removed.
- The old full-application rebuild worktree was removed; its original branch remains. The redundant temporary migration archives, bundles and external bare repositories were subsequently deleted at the owner’s request. Component history is retained in each component .git/ directory.
- A pre-existing duplicate JSX attribute in the reference fixture was removed (kept the conditional last value) to unblock application typecheck.
- App native Release build and physical-device visual/performance tests were not rerun; this is an ownership and build-structure migration, not an optical implementation change.

### Standalone-library acceptance (2026-11-17)

The follow-up refactor split the two packages into complete, independent UI
libraries and reduced NewHu to an adapter, which is what the acceptance above
did not yet cover.

- **ColorOS removed, not hidden.** The family is gone from the Hyper UI theme
  tables, from the theme picker and from both packages. The settings store moved
  to `version: 7`; the migration maps a stored `coloros` to `hyperos`, and
  `normalizeThemeName` also coerces unknown values on hydrate, so a stale or
  hand-edited record cannot reach the registry with no entry.
  `tests/ui/themeMigration.test.ts` pins that behaviour.
- **Hyper UI is HyperOS-only.** No glass material type, no glass branch, no
  second theme family, no Liquid Glass dependency. Its theme has one
  `HyperTheme`; glass-only props were deleted rather than disabled.
- **Liquid Glass is a complete kit.** It owns its theme (palette, geometry and
  the optical `GlassTokens` it previously imported), its controls, primitives,
  motion and page templates, in addition to the native renderer.
- **NewHu is a consumer.** `src/ui/` maps the application contract onto whichever
  package is mounted. Business pages import `@/src/ui` only; the `paths` aliases
  that let them resolve package *sources* were deleted, so resolution goes
  through each package's declared entry points.
- Both packages build, typecheck, test and `npm pack` on their own. Each tarball
  was installed into an empty project and inspected: entry points, type
  declarations and (for Liquid Glass) the native core, patches and the patch CLI
  are all present, and neither tarball contains a reference to the other package.
- `npm run check` passes: 16 Liquid Glass tests, 12 Hyper UI tests, 157 app
  tests, 10 Python gates, TypeScript and ESLint clean.
- Device verification was **not** possible: no Android device was attached
  during this refactor. The Release build result and any visual or performance
  claim must be read from the build log, not assumed.

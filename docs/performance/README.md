# Performance workflow

Long-running historical experiment output (runs/, traces/, APK/build caches and report snapshots) was distilled into the repository root AGENTS.md and removed from the worktree.

Keep repeatable analysis code under scripts/performance/ and Perfetto config under scripts/performance/configs/. Write generated captures to .perf-runs/ or an explicit OUT_DIR; Git ignores those outputs.

Synthetic ADB input frequency is not physical touch FPS. Compare scroll offset, moving frames, route-scene glass optics and installed APK/source SHA together. See AGENTS.md for protocol and rejected approaches.

## Gate tests

`tests/performance/` holds the gates that decide whether a trace is admissible at all: `assert-route-ready.py` (the native UI tree really shows the requested route) and the post-touch sustained-inertia criteria. They are `unittest` cases and run outside the TypeScript suite:

```sh
npm run test:gates   # python3 -m unittest discover -s tests/performance -p 'test_*.py'
```

`npm run check` runs them together with typecheck, lint and the tsx tests, so a gate that silently stops matching the script it guards fails the default check.

Current native Reference-Parity measurements and remaining acceptance work:
[`liquid-glass-reference-parity-results.md`](liquid-glass-reference-parity-results.md).

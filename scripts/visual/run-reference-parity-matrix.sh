#!/usr/bin/env bash
# Capture the installed Android Release against the immutable six-shape WebGL
# reference. The Python capture gate rejects stale/missing optical samples and
# refuses to compare an APK whose SHA differs from the installed base APK.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
if [[ $# -lt 2 ]]; then
  echo "usage: $0 <adb-serial> <output-directory> [capture options]" >&2
  exit 2
fi
SERIAL="$1"
DEST="$2"
shift 2
# Pinned comparison PNGs represent the default, idle material only. Never
# label an interactive-state capture a static WebGL-parity score.
for argument in "$@"; do
  case "$argument" in
    --profile|--profile=*|--progress|--progress=*|--highlight|--highlight=*)
      echo "interaction/highlight overrides need matching WebGL reference images; use capture-reference-parity-android.py directly" >&2
      exit 2
      ;;
  esac
done
export PATH="${HOME}/Library/Android/sdk/platform-tools:$PATH"
BASE="$ROOT/.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix"
SOURCE="$ROOT/assets/images/liquid-glass-reference-fixture.png"
ADB_BIN="${HOME}/Library/Android/sdk/platform-tools/adb"
cd "$ROOT"
# Keep user's Xiaomi Eye Comfort setting intact by default. For an explicit
# pinned-colour capture, opt in to temporarily neutralizing it and restore it
# even if capture fails. This is a display transform, not a glass-optics defect.
previous_eye_mode="$("$ADB_BIN" -s "$SERIAL" shell settings get system screen_paper_mode_enabled | tr -d '\r')"
if [[ "$previous_eye_mode" == "1" ]]; then
  if [[ "${GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE:-0}" != "1" ]]; then
    echo "Display colour transform is active: set GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1 for a temporarily neutralized capture (setting automatically restored)." >&2
    exit 4
  fi
  restore_eye_mode() {
    "$ADB_BIN" -s "$SERIAL" shell settings put system screen_paper_mode_enabled "$previous_eye_mode"
    printf 'Restored system Eye Comfort mode to %s\n' "$previous_eye_mode"
  }
  trap restore_eye_mode EXIT
  "$ADB_BIN" -s "$SERIAL" shell settings put system screen_paper_mode_enabled 0
  sleep 3
fi
python3 scripts/visual/capture-reference-parity-android.py \
  --serial "$SERIAL" --output-dir "$DEST" "$@"
# The reference images use the pinned upstream SHA recorded in
# docs/engineering/liquid-glass-reference-parity.md.
for shape in small long circle rect dialog capsule; do
  [[ -f "$DEST/android-$shape.png" ]] || continue
  case "$shape" in
    small) roi="524,329,392,182" ;;
    long) roi="90,294,1260,252" ;;
    circle) roi="580,280,280,280" ;;
    rect) roi="405,210,630,420" ;;
    dialog) roi="125,105,1190,630" ;;
    capsule) roi="279,266,882,308" ;;
  esac
  python3 scripts/visual/compare-reference.py \
    --reference "$BASE/webgl-$shape.png" \
    --android "$DEST/android-$shape.png" \
    --glass-roi "$roi" \
    --backdrop-roi "0,0,120,100" \
    --source-backdrop "$SOURCE" \
    --require-backdrop-match --max-backdrop-mae 1.0 \
    --output-dir "$DEST/compare-$shape" >/dev/null
done
python3 - "$DEST" <<'PY'
import json, sys
from pathlib import Path
root=Path(sys.argv[1])
# These are the *measured existing baseline*, NOT pixel-perfect acceptance
# thresholds. The pinned fixture/device must not silently regress against it.
baseline={
    "small": (2.653075, 0.945852),
    "long": (2.789, 0.93476),
    "circle": (2.445, 0.94665),
    "rect": (2.758, 0.93069),
    "dialog": (3.572, 0.89696),
    "capsule": (2.653, 0.93583),
}
import os
max_mae_regression=float(os.environ.get("MAX_MAE_REGRESSION", "0.20"))
max_ssim_drop=float(os.environ.get("MAX_SSIM_DROP", "0.004"))
failed=[]
for shape, (prior_mae, prior_ssim) in baseline.items():
    file=root/f"compare-{shape}/metrics.json"
    if not file.exists():
        failed.append(f"{shape}: missing comparison")
        continue
    obj=json.loads(file.read_text())
    glass=obj["glass_roi"]
    control=obj["backdrop_control_roi"]
    mae=float(glass["mae_rgb_0_255"])
    ssim=float(glass["ssim_rgb_gaussian_11_sigma_1_5"])
    print(f"{shape:8s} MAE={mae:.3f}/255  "
          f"SSIM={ssim:.5f}  "
          f"backdrop={control['mae_rgb_0_255']:.3f}/255")
    if mae > prior_mae + max_mae_regression or ssim < prior_ssim - max_ssim_drop:
        failed.append(f"{shape}: MAE {mae:.3f} vs baseline {prior_mae:.3f}; "
                      f"SSIM {ssim:.5f} vs baseline {prior_ssim:.5f}")
if failed:
    for issue in failed:
        print("VISUAL REGRESSION: "+issue, file=sys.stderr)
    raise SystemExit("FAIL: no-regression gate. This does not claim final WebGL parity.")
print("PASS: six shapes did not regress against pinned baseline; pixel parity NOT established.")
PY

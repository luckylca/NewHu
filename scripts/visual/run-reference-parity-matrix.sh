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
    --pass|--pass=*)
      echo "the static matrix fixes pass=0; capture other passes directly with matching references" >&2
      exit 2
      ;;
  esac
done
export PATH="${HOME}/Library/Android/sdk/platform-tools:$PATH"
BASE="${GLASS_REFERENCE_DIR:-$ROOT/.perf-runs/liquid-glass-reference-parity/fixed-input/shape-matrix}"
SOURCE="$ROOT/assets/images/liquid-glass-reference-fixture.png"
ADB_BIN="${HOME}/Library/Android/sdk/platform-tools/adb"
cd "$ROOT"
for shape in small long circle rect dialog capsule; do
  if [[ ! -f "$BASE/$shape-full.png" && ! -f "$BASE/webgl-$shape.png" ]]; then
    echo "Missing WebGL reference for $shape in $BASE; set GLASS_REFERENCE_DIR to the pinned capture directory." >&2
    exit 3
  fi
done
# Keep user's Xiaomi Eye Comfort setting intact by default. For an explicit
# pinned-colour capture, opt in to temporarily neutralizing it. The capture
# also needs the physical 1440x3200/560dpi viewport so the 1440x840 fixture has
# the same pixel geometry as WebGL. Restore all display settings on every exit.
previous_eye_mode="$("$ADB_BIN" -s "$SERIAL" shell settings get system screen_paper_mode_enabled | tr -d '\r')"
if [[ "$previous_eye_mode" == "1" ]]; then
  if [[ "${GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE:-0}" != "1" ]]; then
    echo "Display colour transform is active: set GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1 for a temporarily neutralized capture (setting automatically restored)." >&2
    exit 4
  fi
fi
size_state="$("$ADB_BIN" -s "$SERIAL" shell wm size | tr -d '\r')"
density_state="$("$ADB_BIN" -s "$SERIAL" shell wm density | tr -d '\r')"
physical_size="$(printf '%s\n' "$size_state" | sed -n 's/^Physical size: //p')"
previous_size_override="$(printf '%s\n' "$size_state" | sed -n 's/^Override size: //p')"
physical_density="$(printf '%s\n' "$density_state" | sed -n 's/^Physical density: //p')"
previous_density_override="$(printf '%s\n' "$density_state" | sed -n 's/^Override density: //p')"
if [[ "$physical_size" != "1440x3200" || "$physical_density" != "560" ]]; then
  echo "Pinned fixture requires physical 1440x3200 at 560dpi; got ${physical_size:-unknown} at ${physical_density:-unknown}dpi." >&2
  exit 4
fi
restore_device_state() {
  capture_status=$?
  trap - EXIT
  set +e
  restore_status=0
  if [[ -n "$previous_size_override" ]]; then
    "$ADB_BIN" -s "$SERIAL" shell wm size "$previous_size_override" || restore_status=$?
  else
    "$ADB_BIN" -s "$SERIAL" shell wm size reset || restore_status=$?
  fi
  if [[ -n "$previous_density_override" ]]; then
    "$ADB_BIN" -s "$SERIAL" shell wm density "$previous_density_override" || restore_status=$?
  else
    "$ADB_BIN" -s "$SERIAL" shell wm density reset || restore_status=$?
  fi
  "$ADB_BIN" -s "$SERIAL" shell settings put system screen_paper_mode_enabled "$previous_eye_mode" || restore_status=$?
  printf 'Restored wm size=%s, density=%s, screen_paper_mode_enabled=%s\n' \
    "${previous_size_override:-physical}" "${previous_density_override:-physical}" "$previous_eye_mode"
  if [[ "$restore_status" -ne 0 ]]; then
    echo "Failed to restore one or more display settings." >&2
    exit 1
  fi
  exit "$capture_status"
}
trap restore_device_state EXIT
"$ADB_BIN" -s "$SERIAL" shell wm size "$physical_size"
"$ADB_BIN" -s "$SERIAL" shell wm density "$physical_density"
if [[ "$previous_eye_mode" == "1" ]]; then
  "$ADB_BIN" -s "$SERIAL" shell settings put system screen_paper_mode_enabled 0
  sleep 3
fi
python3 scripts/visual/capture-reference-parity-android.py \
  --serial "$SERIAL" --output-dir "$DEST" --pass 0 "$@"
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
  if [[ -f "$BASE/$shape-full.png" ]]; then
    reference="$BASE/$shape-full.png"
    reference_rect="0,1182,1440,840"
  else
    reference="$BASE/webgl-$shape.png"
    reference_rect=""
  fi
  compare_args=(
    --reference "$reference"
    --android "$DEST/android-$shape.png"
    --glass-roi "$roi"
    --backdrop-roi "0,0,64,840"
    --source-backdrop "$SOURCE"
    --require-backdrop-match --max-backdrop-mae 1.2
    --output-dir "$DEST/compare-$shape"
  )
  if [[ -n "$reference_rect" ]]; then
    compare_args+=(--reference-rect "$reference_rect")
  fi
  python3 scripts/visual/compare-reference.py "${compare_args[@]}" >/dev/null
done
python3 - "$DEST" <<'PY'
import json, sys
from pathlib import Path
root=Path(sys.argv[1])
# Corrected static baseline: chromaticAberration=false, pass=0, and aligned
# WebGL y=1182 / Android y=1180 crops. This is a no-regression gate, not a
# pixel-parity acceptance threshold.
baseline={
    "small": (10.227741, 0.765583),
    "long": (8.471259, 0.802564),
    "circle": (8.912062, 0.798654),
    "rect": (7.025205, 0.831286),
    "dialog": (7.751419, 0.805461),
    "capsule": (7.384913, 0.823540),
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

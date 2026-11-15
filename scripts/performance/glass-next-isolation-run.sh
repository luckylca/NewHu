#!/usr/bin/env bash
# Drive the M0 isolation fixture on a device and collect its telemetry.
#
# One run = one variant (A..E) of app/dev/glass-next-isolation.tsx, captured with
# a screenshot plus the [GLASS_NEXT_ISO] telemetry lines the route logs.
#
# Why a script: adb shell re-parses the deep link, so an unquoted `&` silently
# drops every later query parameter and the run measures the default variant.
# AGENTS.md records a whole invalid screenshot set produced that way. shlex-style
# quoting plus a `dat=` read-back is therefore mandatory, not optional.
#
# Usage:
#   scripts/performance/glass-next-isolation-run.sh A
#   DEVICE_ID=9ea3b4d2 CARDS=20 AUTOSCROLL=1 scripts/performance/glass-next-isolation-run.sh C
set -uo pipefail

VARIANT="${1:-C}"
DEVICE_ID="${DEVICE_ID:-9ea3b4d2}"
PKG="${PKG:-com.anonymous.NewHu}"
CARDS="${CARDS:-12}"
AUTOSCROLL="${AUTOSCROLL:-1}"
SRC="${SRC:-route}"
LAYER="${LAYER:-inflow}"
WIDTH="${WIDTH:-100}"
HEIGHT="${HEIGHT:-124}"
SHARED="${SHARED:-0}"
SHADOW="${SHADOW:-1}"
DENSE="${DENSE:-0}"
PROBE="${PROBE:-0}"
GLASSN="${GLASSN:-99}"
ROWTEXT="${ROWTEXT:-1}"
SETTLE_MS="${SETTLE_MS:-2500}"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$PROJECT_ROOT/.perf-runs/liquid-glass-next/m0/iso-$VARIANT-$SRC-$LAYER-w$WIDTH-h$HEIGHT-s$SHARED-sh$SHADOW-d$DENSE-p$PROBE-g$GLASSN-t$ROWTEXT-$STAMP"
mkdir -p "$OUT"

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

adb -s "$DEVICE_ID" get-state >/dev/null 2>&1 || fail "device $DEVICE_ID not reachable"

# Screen must be on and unlocked or every capture is a lockscreen.
adb -s "$DEVICE_ID" shell input keyevent KEYCODE_WAKEUP >/dev/null 2>&1
adb -s "$DEVICE_ID" shell wm dismiss-keyguard >/dev/null 2>&1

REF="${GLASS_NEXT_REF:-/dev/glass-next-isolation}"
URI="newhu://${REF#/}?exp=${VARIANT}&cards=${CARDS}&autoscroll=${AUTOSCROLL}&src=${SRC}&layer=${LAYER}&w=${WIDTH}&h=${HEIGHT}&shared=${SHARED}&shadow=${SHADOW}&dense=${DENSE}&probe=${PROBE}&glassn=${GLASSN}&rowtext=${ROWTEXT}"

echo "== variant $VARIANT -> $URI"
# Cold start every run: a warm launch keeps the previous route and dumpsys then
# reports the *old* dat=, which is how a whole screenshot set can end up
# measuring one variant. force-stop is what the sibling benchmark scripts do.
adb -s "$DEVICE_ID" shell am force-stop "$PKG"
adb -s "$DEVICE_ID" logcat -c

# Quote the URI for the *remote* shell; otherwise adb strips everything after '&'.
QUOTED=$(python3 -c 'import shlex,sys; print(shlex.quote(sys.argv[1]))' "$URI")
adb -s "$DEVICE_ID" shell am start -W -a android.intent.action.VIEW -d "$QUOTED" "$PKG/.MainActivity" > "$OUT/am-start.txt" 2>&1
cat "$OUT/am-start.txt"

# Verify the intent that actually arrived, not the one we hoped for.
sleep 1
adb -s "$DEVICE_ID" shell dumpsys activity activities > "$OUT/activities.txt" 2>&1
ACTUAL=$(grep -m1 -o 'dat=newhu://[^ }]*' "$OUT/activities.txt" | sed 's/^dat=//')
echo "== actual dat: ${ACTUAL:-<none>}"
case "$ACTUAL" in
    *"exp=$VARIANT"*"cards=$CARDS"*) : ;;
    *) fail "deep link parameters did not survive: expected exp=$VARIANT&cards=$CARDS, got '${ACTUAL:-<none>}'" ;;
esac

sleep "$(python3 -c "print($SETTLE_MS/1000)")"

adb -s "$DEVICE_ID" exec-out screencap -p > "$OUT/screen.png"
python3 - "$OUT/screen.png" <<'PY'
import sys, struct
p = sys.argv[1]
with open(p, 'rb') as fh:
    head = fh.read(33)
if head[:8] != b'\x89PNG\r\n\x1a\n':
    print('WARNING: screenshot is not a PNG (device likely locked or secure window)')
    sys.exit(0)
w, h = struct.unpack('>II', head[16:24])
print(f'== screenshot {w}x{h} -> {p}')
PY

adb -s "$DEVICE_ID" logcat -d -s ReactNativeJS:V > "$OUT/logcat-reactnativejs.txt" 2>&1
grep -o '\[GLASS_NEXT_ISO\].*' "$OUT/logcat-reactnativejs.txt" > "$OUT/iso-lines.jsonl" 2>/dev/null || true

if [ -s "$OUT/iso-lines.jsonl" ]; then
    echo "== telemetry"
    cat "$OUT/iso-lines.jsonl"
else
    echo "== no [GLASS_NEXT_ISO] lines captured (route may not have finished sampling)"
fi

echo "== artifacts: $OUT"

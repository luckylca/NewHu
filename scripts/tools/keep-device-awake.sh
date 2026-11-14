#!/usr/bin/env bash
# Keep the test device awake during long builds/traces.
#
# Screen timeout on the K70 Pro is 10 minutes and a locked screen invalidates
# every visual and frame-timeline capture. This script only issues non-touching
# input events, so it can never dismiss a dialog, tap a button or leave the app
# on a different route:
#   * KEYCODE_WAKEUP turns the panel on.
#   * wm dismiss-keyguard clears the keyguard only when the panel was off.
#   * svc power stayon usb additionally asks the platform to hold the screen
#     while USB is connected (a runtime setting, reverts on reboot).
#
# It never clears app data, never installs anything and never taps the screen.
#
# Usage:  ./scripts/tools/keep-device-awake.sh [interval-seconds] [device-serial]
# Stop:   kill <pid>   /   touch .perf-runs/keep-awake.stop
set -uo pipefail

INTERVAL="${1:-60}"
SERIAL="${2:-${DEVICE_ID:-9ea3b4d2}}"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STOP_FILE="$PROJECT_ROOT/.perf-runs/keep-awake.stop"
LOG_FILE="$PROJECT_ROOT/.perf-runs/keep-awake.log"

mkdir -p "$(dirname "$LOG_FILE")"
rm -f "$STOP_FILE"

log() { printf '%s %s\n' "$(date '+%H:%M:%S')" "$*" | tee -a "$LOG_FILE"; }

adb -s "$SERIAL" get-state >/dev/null 2>&1 || { log "device $SERIAL not reachable"; exit 1; }
adb -s "$SERIAL" shell svc power stayon true >/dev/null 2>&1
log "keep-awake started for $SERIAL every ${INTERVAL}s (stayon=usb)"

while true; do
    if [ -f "$STOP_FILE" ]; then
        log "stop file present, exiting"
        exit 0
    fi
    state="$(adb -s "$SERIAL" get-state 2>/dev/null || echo offline)"
    if [ "$state" != "device" ]; then
        log "device $state, retrying"
        sleep "$INTERVAL"
        continue
    fi
    display="$(adb -s "$SERIAL" shell dumpsys power 2>/dev/null | grep -m1 'mWakefulness=' | tr -d '\r')"
    case "$display" in
        *Awake*) log "awake" ;;
        *)
            adb -s "$SERIAL" shell input keyevent KEYCODE_WAKEUP >/dev/null 2>&1
            adb -s "$SERIAL" shell wm dismiss-keyguard >/dev/null 2>&1
            log "panel was ${display:-unknown}, woke it"
            ;;
    esac
    sleep "$INTERVAL"
done

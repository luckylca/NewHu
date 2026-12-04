#!/usr/bin/env python3
"""Measure real post-touch scroll/present windows in a packaged Android consumer."""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[2]
GLASS = ROOT / "project/react-native-liquid-glass"


def run(args, **kwargs):
    return subprocess.run(args, check=True, timeout=kwargs.pop("timeout", 30), **kwargs)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def verify_bundle(apk, android, package_root):
    bundle = android / "app/build/generated/assets/createBundleReleaseJsAndAssets/index.android.bundle"
    sourcemap = android / "app/build/generated/sourcemaps/react/release/index.android.bundle.map"
    with zipfile.ZipFile(apk) as archive:
        embedded = hashlib.sha256(archive.read("assets/index.android.bundle")).hexdigest()
    if embedded != digest(bundle):
        raise RuntimeError("APK bundle differs from build output")
    data = json.loads(sourcemap.read_text(encoding="utf-8"))
    checked = []
    for name, content in zip(data["sources"], data["sourcesContent"]):
        normalized = name.replace("\\", "/")
        marker = next((m for m in ("project/react-native-liquid-glass/",
                                  "node_modules/@luckylca/react-native-liquid-glass/") if m in normalized), None)
        if marker is None or content is None:
            continue
        relative = normalized.split(marker, 1)[1]
        source = (package_root / relative).resolve()
        if not source.is_relative_to(package_root.resolve()):
            raise RuntimeError("Invalid package source path")
        if source.read_text(encoding="utf-8").replace("\r\n", "\n") != content.replace("\r\n", "\n"):
            raise RuntimeError(f"Stale packaged JS: {relative}")
        checked.append(relative)
    if not checked:
        raise RuntimeError("No component package modules in source map")
    return {"embedded_bundle_sha256": embedded, "source_map_sha256": digest(sourcemap),
            "verified_package_modules": checked}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--device", required=True)
    parser.add_argument("--apk", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--trace-processor", required=True)
    parser.add_argument("--host", choices=("newhu", "demo"), default="newhu")
    parser.add_argument("--routes", default="settings,themeSet")
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--distance", type=int, default=180)
    parser.add_argument("--gesture-ms", type=int, default=180)
    parser.add_argument("--start-x", type=int)
    parser.add_argument("--start-y", type=int)
    parser.add_argument("--resume-before-trace", action="store_true",
                        help="Measure after a background/foreground cycle (also retries lazy diagnostic startup)")
    parser.add_argument("--source-manifest", type=Path,
                        help="Reuse provenance of this exact APK when running a retained A build")
    args = parser.parse_args()
    if args.repeats < 3:
        parser.error("at least three repetitions are required")
    package = "com.anonymous.NewHu" if args.host == "newhu" else "io.github.luckylca.liquidglass.showcase"
    routes = args.routes.split(",")
    allowed = {"settings": "设置", "themeSet": "主题设置", "home": "知乎推荐"} if args.host == "newhu" else {"more-controls": "More Controls"}
    if any(route not in allowed for route in routes):
        parser.error("unsupported route for selected host")
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    adb = ["adb", "-s", args.device]

    def shell(*values):
        return run(adb + ["shell", *values], capture_output=True).stdout.decode("utf-8").strip()

    def screenshot(path):
        path.write_bytes(run(adb + ["exec-out", "screencap", "-p"], capture_output=True).stdout)

    def ui(path):
        remote = "/sdcard/newhu-ui-regression.xml"
        shell("rm", "-f", remote)
        message = shell("uiautomator", "dump", remote)
        if "dumped to:" not in message:
            raise RuntimeError("UI dump failed; refusing stale XML")
        raw = run(adb + ["exec-out", "cat", remote], capture_output=True).stdout
        path.write_bytes(raw)
        return ET.fromstring(raw)

    apk_hash = digest(args.apk)
    android = ROOT / "android" if args.host == "newhu" else GLASS / "example/android"
    package_root = GLASS if args.host == "newhu" else GLASS / "example/node_modules/@luckylca/react-native-liquid-glass"
    if args.source_manifest:
        provenance = json.loads(args.source_manifest.read_text(encoding="utf-8"))
        if provenance["apk_sha256"] != apk_hash:
            raise RuntimeError("Source manifest belongs to another APK")
    else:
        provenance = {
            "apk_sha256": apk_hash, "bundle": verify_bundle(args.apk, android, package_root),
            "newhu_head": run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True).stdout.decode().strip(),
            "glass_head": run(["git", "rev-parse", "HEAD"], cwd=GLASS, capture_output=True).stdout.decode().strip(),
            "newhu_dirty": run(["git", "status", "--short"], cwd=ROOT, capture_output=True).stdout.decode(),
            "glass_dirty": run(["git", "status", "--short"], cwd=GLASS, capture_output=True).stdout.decode(),
            "package_sources": {str(p.relative_to(package_root)): digest(p)
                                for folder in ("src", "android/src/main", "android-core/src/main")
                                for p in (package_root / folder).rglob("*")
                                if p.is_file() and p.suffix in (".ts", ".tsx", ".kt")},
        }
    run(adb + ["install", "-r", str(args.apk.resolve())], capture_output=True, timeout=120)
    installed = shell("pm", "path", package).splitlines()[0].removeprefix("package:")
    installed_hash = shell("sha256sum", installed).split()[0]
    if installed_hash != apk_hash:
        raise RuntimeError("Installed APK hash differs")
    previous = {key: shell("settings", "get", "global", key)
                for key in ("liquid_glass_telemetry", "liquid_glass_detailed_trace")}
    screen_size = shell("wm", "size")
    screen_w, screen_h = map(int, re.findall(r"(\d+)x(\d+)", screen_size)[-1])
    start_x = args.start_x if args.start_x is not None else round(screen_w * .02)
    start_y = args.start_y if args.start_y is not None else round(screen_h * .807)
    if not (0 <= start_x < screen_w and 0 < start_y - args.distance < start_y < screen_h):
        raise RuntimeError("Gesture must remain inside this device's viewport")
    (out / "manifest.json").write_text(json.dumps({**provenance, "installed_apk_sha256": installed_hash,
        "device": args.device, "model": shell("getprop", "ro.product.model"), "host": args.host,
        "screen_size": screen_size, "telemetry_settings_before": previous,
        "routes": routes, "resumed_before_trace": args.resume_before_trace,
        "input": "ADB synthetic swipe; no physical-finger claim"}, indent=2), encoding="utf-8")
    module_spec = importlib.util.spec_from_file_location("glass_analysis", GLASS / "scripts/performance/analyze-expo-perf.py")
    analysis = importlib.util.module_from_spec(module_spec)
    module_spec.loader.exec_module(analysis)
    results = []
    try:
        shell("settings", "put", "global", "liquid_glass_telemetry", "1")
        shell("settings", "put", "global", "liquid_glass_detailed_trace", "0")
        for route in routes:
            for repeat in range(1, args.repeats + 1):
                case = out / f"{route}-{repeat}"
                case.mkdir()
                print(f"Measuring {case.name}", flush=True)
                shell("am", "force-stop", package)
                if args.host == "newhu":
                    # /home renders the page alone; / mounts the real PagerView
                    # and floating navigation used by the shipped application.
                    uri = "newhu:///" if route == "home" else f"newhu://{route}"
                    shell("am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", uri, package)
                else:
                    shell("am", "start", "-W", "-n", f"{package}/.MainActivity")
                    time.sleep(1)
                    tree = ui(case / "catalog.xml")
                    node = next(n for n in tree.iter("node") if n.get("text") == "更多控件")
                    bounds = list(map(int, re.findall(r"\d+", node.get("bounds"))))
                    shell("input", "tap", str((bounds[0] + bounds[2]) // 2), str((bounds[1] + bounds[3]) // 2))
                time.sleep(1.3)
                if args.resume_before_trace:
                    shell("input", "keyevent", "KEYCODE_HOME")
                    shell("am", "start", "-W", "-n", f"{package}/.MainActivity")
                    time.sleep(.5)
                tree = ui(case / "route.xml")
                if not any(n.get("text") == allowed[route] for n in tree.iter("node")):
                    raise RuntimeError(f"Failed to enter {route}")
                if args.host == "newhu" and route == "home" and not any(
                    n.get("content-desc") == "底部导航" for n in tree.iter("node")
                ):
                    raise RuntimeError("Home must include the actual bottom navigation")
                (case / "activity.txt").write_text(shell("dumpsys", "activity", "activities"), encoding="utf-8")
                (case / "display.txt").write_text(shell("dumpsys", "display"), encoding="utf-8")
                for service in ("battery", "thermalservice"):
                    (case / f"{service}-before.txt").write_text(shell("dumpsys", service), encoding="utf-8")
                screenshot(case / "before.png")
                pid = shell("pidof", package)
                config = f'''buffers {{ size_kb: 131072 fill_policy: DISCARD }}
duration_ms: 8000
data_sources {{ config {{ name: "linux.ftrace" ftrace_config {{
 atrace_categories: "gfx" atrace_categories: "view" atrace_categories: "input"
 atrace_categories: "app" atrace_apps: "{package}" buffer_size_kb: 8192
}} }} }}
data_sources {{ config {{ name: "android.surfaceflinger.frametimeline" }} }}
'''
                (case / "config.pbtxt").write_text(config, encoding="utf-8")
                remote = f"/data/misc/perfetto-traces/glass-ui-{int(time.time())}.pftrace"
                run(adb + ["shell", "perfetto", "--txt", "--background-wait", "-c", "-", "-o", remote],
                    input=config.encode(), capture_output=True)
                started = time.monotonic()
                before = float(shell("cat", "/proc/uptime").split()[0])
                shell("input", "swipe", str(start_x), str(start_y), str(start_x), str(start_y - args.distance), str(args.gesture_ms))
                after = float(shell("cat", "/proc/uptime").split()[0])
                time.sleep(1.2)
                screenshot(case / "after.png")
                while time.monotonic() - started < 8.4:
                    time.sleep(.3)
                run(adb + ["pull", remote, str(case / "frame-timeline.pftrace")], capture_output=True)
                same_pid = bool(pid) and pid == shell("pidof", package)
                (case / "gesture.json").write_text(json.dumps({"uptime_before": before, "uptime_after": after,
                    "pid": pid, "valid_pid": same_pid, "distance": args.distance, "duration_ms": args.gesture_ms,
                    "from": [start_x, start_y], "to": [start_x, start_y - args.distance]}, indent=2))
                frames = analysis.query(args.trace_processor, case, "frames", analysis.FRAME_PRESENTATIONS_SQL.replace(
                    "io.github.luckylca.liquidglass.showcase.MainActivity", f"{package}.MainActivity"))
                unresolved = sum(row["present_ns"] in ("", "[NULL]") and row["present_type"] != "Dropped Frame" for row in frames)
                frames = [row for row in frames if row["present_ns"] not in ("", "[NULL]")]
                offsets = analysis.query(args.trace_processor, case, "offsets", '''SELECT t.name,c.ts,c.value
                  FROM counter c JOIN counter_track t ON t.id=c.track_id
                  WHERE t.name LIKE 'LiquidGlass.EffectiveScroll.%.nativeOffsetY' ORDER BY c.ts;''')
                tracks = {}
                for row in offsets:
                    tracks.setdefault(row["name"], []).append(row)
                track = max(tracks, key=lambda key: max(float(r["value"]) for r in tracks[key]) - min(float(r["value"]) for r in tracks[key]), default="")
                errors = analysis.query(args.trace_processor, case, "errors", "SELECT name,value FROM stats WHERE severity='error' AND value>0;")
                measurement = analysis.motion_window(tracks.get(track, []), frames, int(after * 1e9), int((after + 3) * 1e9))
                result = {"case": case.name, "valid_pid": same_pid, "track": track, "trace_errors": errors,
                          "unresolved_frames": unresolved, "post_touch": measurement,
                          "valid": same_pid and not errors and not unresolved and measurement.get("valid_inertia", False)}
                (case / "summary.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
                results.append(result)
                print(json.dumps(result), flush=True)
                (out / "summary.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    finally:
        for key, value in previous.items():
            shell("settings", "delete", "global", key) if value == "null" else shell("settings", "put", "global", key, value)


if __name__ == "__main__":
    main()

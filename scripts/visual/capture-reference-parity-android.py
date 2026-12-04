#!/usr/bin/env python3
"""Cold-start and capture the Android parity fixture on one explicit ADB device."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import shlex
import subprocess
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms


ROOT = Path(__file__).resolve().parents[2]
PRESETS = {
    "small": (524, 329, 392, 182),
    "long": (90, 294, 1260, 252),
    "circle": (580, 280, 280, 280),
    "rect": (405, 210, 630, 420),
    "dialog": (125, 105, 1190, 630),
    "capsule": (279, 266, 882, 308),
}
SOURCE_FILES = (
    "app/dev/glass-reference-parity.tsx",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/core/shader/ReferenceParityGlassShader.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/core/shader/ReferenceBackdropBlurShader.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/rendering/GlassSurfaceRenderer.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/optics/GlassOpticsShader.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/optics/GlassUniformBinder.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/backdrop/GlassViewController.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/backdrop/internal/GlassViewRenderer.kt",
    "project/react-native-liquid-glass/android-core/src/main/java/io/github/luckylca/liquidglass/core/geometry/G2RoundedRectangle.kt",
    "project/react-native-liquid-glass/src/GlassSurface.tsx",
)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_srgb(path: Path) -> Image.Image:
    image = Image.open(path)
    profile = image.info.get("icc_profile")
    if not profile:
        return image.convert("RGB")
    return ImageCms.profileToProfile(
        image.convert("RGB"),
        ImageCms.ImageCmsProfile(io.BytesIO(profile)),
        ImageCms.createProfile("sRGB"),
        outputMode="RGB",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serial", required=True, help="ADB serial; no implicit device selection")
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--preset", nargs="+", choices=tuple(PRESETS), default=list(PRESETS))
    parser.add_argument("--profile", choices=("button", "toggle", "slider", "tab"))
    parser.add_argument("--progress", type=float, default=0.0)
    parser.add_argument("--highlight", choices=("default", "ambient", "plain"), default="default")
    parser.add_argument("--pass", dest="capture_pass", choices=("0", "1", "2"), default="0")
    parser.add_argument("--package", default="com.anonymous.NewHu")
    parser.add_argument("--activity", default="com.anonymous.NewHu/.MainActivity")
    parser.add_argument("--settle-seconds", type=float, default=4.5)
    parser.add_argument("--ready-timeout-seconds", type=float, default=12.0)
    parser.add_argument("--max-backdrop-mae", type=float, default=1.0)
    parser.add_argument(
        "--source-backdrop",
        type=Path,
        default=ROOT / "assets/images/liquid-glass-reference-fixture.png",
    )
    parser.add_argument(
        "--min-core-changed-share",
        type=float,
        default=0.4,
        help="fail if fewer than this share of interior pixels differ from the source (detects missing sampling)",
    )
    args = parser.parse_args()
    if (args.settle_seconds < 0 or args.ready_timeout_seconds < 0 or args.max_backdrop_mae < 0
            or not 0 <= args.min_core_changed_share <= 1 or not 0 <= args.progress <= 1):
        parser.error("settle seconds, ready timeout, backdrop error and progress must be in range")

    def adb(*parts: str) -> bytes:
        result = subprocess.run(
            ["adb", "-s", args.serial, *parts],
            check=True,
            capture_output=True,
            timeout=30,
        )
        return result.stdout

    local_apk = ROOT / "android/app/build/outputs/apk/release/app-release.apk"
    if not local_apk.exists():
        raise SystemExit(f"Release APK not found: {local_apk}")
    local_apk_hash = sha256(local_apk.read_bytes())
    package_path_output = adb("shell", "pm", "path", args.package).decode().strip()
    package_paths = [line.partition(":")[2] for line in package_path_output.splitlines() if ":" in line]
    if not package_paths or not package_paths[0]:
        raise SystemExit(f"package is not installed: {args.package}")
    installed_hash = sha256(adb("exec-out", "cat", package_paths[0]))
    if local_apk_hash != installed_hash:
        raise SystemExit(
            f"Release APK mismatch: local={local_apk_hash}, installed base.apk={installed_hash}"
        )

    # Xiaomi HyperOS applies its Eye Comfort transform to screencap RGB.
    # Pinned browser references were captured without this system-wide
    # transform; reject rather than score a completely different colour space.
    # The matrix wrapper has an explicit opt-in to disable it temporarily
    # and restore the original user setting via a shell EXIT trap.
    eye_mode = adb("shell", "settings", "get", "system", "screen_paper_mode_enabled").decode().strip()
    if eye_mode == "1":
        raise SystemExit(
            "System Eye Comfort mode is enabled (screen_paper_mode_enabled=1): "
            "fixed WebGL colour comparison is invalid. Use "
            "GLASS_CAPTURE_TEMP_DISABLE_EYE_MODE=1 with run-reference-parity-matrix.sh "
            "for automatic temporary neutralization and restoration."
        )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    backdrop = load_srgb(args.source_backdrop)
    if backdrop.size != (1440, 840):
        raise SystemExit(f"fixture source must be 1440x840; got {backdrop.size}")
    source_pixels = np.asarray(backdrop, dtype=np.int16)
    rows = []
    for preset in args.preset:
        adb("shell", "am", "force-stop", args.package)
        uri = (f"newhu://dev/glass-reference-parity?preset={preset}"
               f"&highlight={args.highlight}&progress={args.progress}"
               f"&pass={args.capture_pass}"
               + (f"&profile={args.profile}" if args.profile else ""))
        adb(
            "shell", "am", "start", "-W", "-n", args.activity,
            # adb shell reconstructs a command string on the device. Without
            # quoting, the shell treats URL '&' as a background operator and
            # silently drops highlight, profile and progress query parameters.
            "-a", "android.intent.action.VIEW", "-d", shlex.quote(uri),
        )
        time.sleep(args.settle_seconds)
        activity_state = adb("shell", "dumpsys", "activity", "activities").decode(errors="replace")
        if args.package not in activity_state or "topResumedActivity" not in activity_state:
            raise SystemExit(f"target Activity did not resume for preset={preset}")
        # Validate the *actual* native Intent, not merely the URI supplied
        # to adb. An unescaped '&' previously made all interactive screenshots
        # silently capture the default state while differing in status-bar data.
        if f"dat={uri}" not in activity_state:
            raise SystemExit(
                f"target Activity did not receive the complete fixture query: {uri}"
            )
        crop_path = args.output_dir / f"android-{preset}.png"
        full_path = args.output_dir / f"android-{preset}-full.png"
        started = time.monotonic()
        retries = 0
        # Cold-start image decoding can lag behind Activity onResume. The
        # optical-changed-share test alone also passes on a solid dark blank
        # screen. Require the unmodified backdrop control to match FIRST.
        while True:
            screenshot = adb("exec-out", "screencap", "-p")
            full = Image.open(io.BytesIO(screenshot))
            if full.size != (1440, 3200):
                raise SystemExit(f"expected 1440x3200 device capture; got {full.size}")
            icc = full.info.get("icc_profile")
            crop = full.crop((0, 1180, 1440, 2020))
            crop.save(crop_path, icc_profile=icc)
            full_path.write_bytes(screenshot)
            actual = np.asarray(load_srgb(crop_path), dtype=np.int16)
            control_error = float(np.abs(actual[:100, :120] - source_pixels[:100, :120]).mean())
            x, y, width, height = PRESETS[preset]
            inset = 12
            core_delta = np.abs(
                actual[y + inset:y + height - inset, x + inset:x + width - inset]
                - source_pixels[y + inset:y + height - inset, x + inset:x + width - inset]
            ).max(axis=2)
            changed_share = float(np.mean(core_delta > 5))
            if control_error <= args.max_backdrop_mae and changed_share >= args.min_core_changed_share:
                break
            if time.monotonic() - started >= args.ready_timeout_seconds:
                raise SystemExit(
                    f"fixture not ready for {preset}: outside backdrop MAE={control_error:.3f}"
                    f" (maximum {args.max_backdrop_mae}), core_changed_share={changed_share:.4f}"
                    f" (minimum {args.min_core_changed_share}); latest screenshot at {full_path}"
                )
            retries += 1
            time.sleep(1.0)
        row = {
            "preset": preset,
            "route": uri,
            "fullScreenshot": str(full_path),
            "crop": str(crop_path),
            "fullScreenshotSha256": sha256(screenshot),
            "coreChangedShareAbove5": changed_share,
            "outsideBackdropMAE": control_error,
            "readinessRetries": retries,
        }
        rows.append(row)
        print(f"{preset}: core_changed_share={changed_share:.4f} backdrop_mae={control_error:.3f} retries={retries} sha256={row['fullScreenshotSha256']}", flush=True)

    def property_value(name: str) -> str:
        return adb("shell", "getprop", name).decode(errors="replace").strip()

    density_text = adb("shell", "wm", "density").decode(errors="replace")
    density_match = re.search(r"Physical density:\s*(\d+)", density_text)
    refresh_text = adb("shell", "dumpsys", "display").decode(errors="replace")
    refresh_match = re.search(r"refreshRate=([0-9.]+)", refresh_text)
    manifest = {
        "device": args.serial,
        "model": property_value("ro.product.model"),
        "android": property_value("ro.build.version.release"),
        "displayPx": [1440, 3200],
        "densityDpi": int(density_match.group(1)) if density_match else None,
        "refreshRateHz": float(refresh_match.group(1)) if refresh_match else None,
        "referenceCommit": "0b90f9fc1cea8c7e59825f9aff1cbb96674b5b80",
        "releaseApkLocalSha256": local_apk_hash,
        "installedBaseApkSha256": installed_hash,
        "sourceSha256": {path: sha256((ROOT / path).read_bytes()) for path in SOURCE_FILES},
        "sourceBackdrop": str(args.source_backdrop),
        "fixtureInteractionProfile": args.profile,
        "fixtureProgress": args.progress,
        "fixtureHighlight": args.highlight,
        "fixturePass": args.capture_pass,
        "fixtureNativeEngine": "core",
        "fixtureBlurRadiusDp": 2,
        "fixtureChromaticAberration": 0,
        "capture": "explicit serial; cold start; verify Intent; wait for backdrop control and optical sample; ICC-preserving crop",
        "readiness": {
            "maxAdditionalWaitSeconds": args.ready_timeout_seconds,
            "maxBackdropControlMAE": args.max_backdrop_mae,
            "backdropControlROI": [0, 0, 120, 100],
        },
        "opticalSampleGate": {
            "interiorInsetPx": 12,
            "perChannelDeltaThreshold": 5,
            "minimumChangedShare": args.min_core_changed_share,
        },
        "rows": rows,
    }
    manifest_path = args.output_dir / "android-capture-manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"manifest: {manifest_path}")


if __name__ == "__main__":
    main()

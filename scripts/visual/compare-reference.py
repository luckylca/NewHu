#!/usr/bin/env python3
"""Compare aligned reference and Android fixture captures without resizing.

Reports full-frame and glass-ROI metrics and writes a 50% overlay and absolute
pixel-error heatmap. The SSIM value is the standard Gaussian-window form with
an 11x11, sigma=1.5 window, evaluated in RGB and reported as mean channel SSIM.
"""
from __future__ import annotations

import argparse
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms


def crop(image: Image.Image, rect: tuple[int, int, int, int] | None) -> Image.Image:
    if rect is None:
        return image
    x, y, width, height = rect
    return image.crop((x, y, x + width, y + height))


def load_srgb(path: Path) -> tuple[Image.Image, str]:
    image = Image.open(path)
    embedded = image.info.get("icc_profile")
    if embedded:
        source_profile = ImageCms.ImageCmsProfile(io.BytesIO(embedded))
        srgb_profile = ImageCms.createProfile("sRGB")
        image = ImageCms.profileToProfile(
            image.convert("RGB"), source_profile, srgb_profile, outputMode="RGB"
        )
        return image, "embedded ICC converted to sRGB"
    return image.convert("RGB"), "assumed sRGB (no embedded ICC)"


def gaussian_blur(image: np.ndarray, sigma: float = 1.5, radius: int = 5) -> np.ndarray:
    coords = np.arange(-radius, radius + 1, dtype=np.float64)
    kernel = np.exp(-(coords * coords) / (2 * sigma * sigma))
    kernel /= kernel.sum()
    padded = np.pad(image.astype(np.float64), ((0, 0), (radius, radius), (0, 0)), mode="edge")
    horizontal = np.zeros_like(image, dtype=np.float64)
    for index, weight in enumerate(kernel):
        horizontal += padded[:, index:index + image.shape[1], :] * weight
    padded = np.pad(horizontal, ((radius, radius), (0, 0), (0, 0)), mode="edge")
    vertical = np.zeros_like(horizontal)
    for index, weight in enumerate(kernel):
        vertical += padded[index:index + image.shape[0], :, :] * weight
    return vertical


def ssim(reference: np.ndarray, actual: np.ndarray) -> float:
    x = reference.astype(np.float64)
    y = actual.astype(np.float64)
    mean_x = gaussian_blur(x)
    mean_y = gaussian_blur(y)
    mean_x2 = mean_x * mean_x
    mean_y2 = mean_y * mean_y
    mean_xy = mean_x * mean_y
    variance_x = gaussian_blur(x * x) - mean_x2
    variance_y = gaussian_blur(y * y) - mean_y2
    covariance = gaussian_blur(x * y) - mean_xy
    c1 = (0.01 * 255) ** 2
    c2 = (0.03 * 255) ** 2
    result = ((2 * mean_xy + c1) * (2 * covariance + c2)) / ((mean_x2 + mean_y2 + c1) * (variance_x + variance_y + c2))
    return float(result.mean())


def edge_f1(reference: np.ndarray, actual: np.ndarray) -> float:
    def edge(rgb: np.ndarray) -> np.ndarray:
        gray = rgb.astype(np.float32).mean(axis=2)
        dx = np.zeros_like(gray)
        dy = np.zeros_like(gray)
        dx[:, 1:-1] = (gray[:, 2:] - gray[:, :-2]) * 0.5
        dy[1:-1, :] = (gray[2:, :] - gray[:-2, :]) * 0.5
        magnitude = np.hypot(dx, dy)
        threshold = max(float(np.percentile(magnitude, 85)), 8.0)
        return magnitude >= threshold

    a = edge(reference)
    b = edge(actual)

    def near(mask: np.ndarray) -> np.ndarray:
        padded = np.pad(mask, 1)
        result = np.zeros_like(mask)
        for y in range(3):
            for x in range(3):
                result |= padded[y:y + mask.shape[0], x:x + mask.shape[1]]
        return result

    precision = float((b & near(a)).sum()) / max(int(b.sum()), 1)
    recall = float((a & near(b)).sum()) / max(int(a.sum()), 1)
    return 2 * precision * recall / max(precision + recall, 1e-12)


def effect_mask(image: np.ndarray, backdrop: np.ndarray, threshold: int) -> np.ndarray:
    delta = np.abs(image.astype(np.int16) - backdrop.astype(np.int16))
    return delta.max(axis=2) > threshold


def effect_mask_metrics(reference: np.ndarray, actual: np.ndarray) -> dict[str, float | int]:
    intersection = np.logical_and(reference, actual).sum()
    union = np.logical_or(reference, actual).sum()
    ref_edge = reference & ~erode3x3(reference)
    app_edge = actual & ~erode3x3(actual)
    precision = float((app_edge & dilate3x3(ref_edge)).sum()) / max(int(app_edge.sum()), 1)
    recall = float((ref_edge & dilate3x3(app_edge)).sum()) / max(int(ref_edge.sum()), 1)
    return {
        "reference_changed_pixels": int(reference.sum()),
        "android_changed_pixels": int(actual.sum()),
        "changed_region_iou": float(intersection / max(union, 1)),
        "changed_region_boundary_f1_tolerance_1px": float(
            2 * precision * recall / max(precision + recall, 1e-12)
        ),
    }


def dilate3x3(mask: np.ndarray) -> np.ndarray:
    padded = np.pad(mask, 1)
    result = np.zeros_like(mask)
    for y in range(3):
        for x in range(3):
            result |= padded[y:y + mask.shape[0], x:x + mask.shape[1]]
    return result


def erode3x3(mask: np.ndarray) -> np.ndarray:
    padded = np.pad(mask, 1)
    result = np.ones_like(mask)
    for y in range(3):
        for x in range(3):
            result &= padded[y:y + mask.shape[0], x:x + mask.shape[1]]
    return result


def metrics(reference: Image.Image, actual: Image.Image) -> dict[str, float]:
    x = np.asarray(reference.convert("RGB"), dtype=np.uint8)
    y = np.asarray(actual.convert("RGB"), dtype=np.uint8)
    error = x.astype(np.float32) - y.astype(np.float32)
    mae = float(np.abs(error).mean())
    mse = float(np.square(error).mean())
    hist_delta = 0.0
    for channel in range(3):
        hx = np.histogram(x[:, :, channel], bins=64, range=(0, 256))[0].astype(np.float64)
        hy = np.histogram(y[:, :, channel], bins=64, range=(0, 256))[0].astype(np.float64)
        hx /= max(hx.sum(), 1)
        hy /= max(hy.sum(), 1)
        hist_delta += float(np.abs(hx - hy).sum() / 2)
    return {
        "mae_rgb_0_255": mae,
        "psnr_db": float("inf") if mse == 0 else float(10 * np.log10(255 * 255 / mse)),
        "ssim_rgb_gaussian_11_sigma_1_5": ssim(x, y),
        "edge_f1_tolerance_1px": edge_f1(x, y),
        "mean_channel_histogram_tv": hist_delta / 3,
    }


def parse_rect(value: str | None) -> tuple[int, int, int, int] | None:
    if value is None:
        return None
    parts = tuple(int(item) for item in value.split(","))
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("expected x,y,width,height")
    return parts


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, required=True)
    parser.add_argument("--android", type=Path, required=True)
    parser.add_argument("--reference-rect", type=parse_rect)
    parser.add_argument("--android-rect", type=parse_rect)
    parser.add_argument("--glass-roi", type=parse_rect, help="x,y,width,height in the aligned crop")
    parser.add_argument("--backdrop-roi", type=parse_rect, help="control ROI outside the glass in the aligned crop")
    parser.add_argument(
        "--source-backdrop",
        type=Path,
        help="unaltered fixture background image used to measure the changed-region mask",
    )
    parser.add_argument(
        "--mask-delta-threshold",
        type=int,
        default=2,
        help="channel delta above which a pixel is considered changed (default: 2; diagnostic only)",
    )
    parser.add_argument(
        "--require-backdrop-match",
        action="store_true",
        help="fail unless a control ROI outside the glass matches within the configured MAE",
    )
    parser.add_argument(
        "--max-backdrop-mae",
        type=float,
        default=1.0,
        help="maximum RGB MAE (0..255) for the backdrop control ROI (default: 1.0)",
    )
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()

    reference_image, reference_profile = load_srgb(args.reference)
    android_image, android_profile = load_srgb(args.android)
    ref = crop(reference_image, args.reference_rect)
    app = crop(android_image, args.android_rect)
    if ref.size != app.size:
        raise SystemExit(f"aligned crops must have identical dimensions; got reference={ref.size}, Android={app.size}; no resizing is performed")
    if args.require_backdrop_match and args.backdrop_roi is None:
        raise SystemExit("--require-backdrop-match requires --backdrop-roi")
    if args.source_backdrop and args.glass_roi is None:
        raise SystemExit("--source-backdrop requires --glass-roi")
    ref_np = np.asarray(ref, dtype=np.uint8)
    app_np = np.asarray(app, dtype=np.uint8)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    ref.save(args.output_dir / "reference-aligned.png")
    app.save(args.output_dir / "android-aligned.png")
    Image.blend(ref, app, 0.5).save(args.output_dir / "overlay.png")
    heat = np.clip(np.abs(ref_np.astype(np.int16) - app_np.astype(np.int16)).max(axis=2) * 4, 0, 255).astype(np.uint8)
    heat_rgb = np.zeros((*heat.shape, 3), dtype=np.uint8)
    heat_rgb[:, :, 0] = heat
    heat_rgb[:, :, 1] = (heat * 0.15).astype(np.uint8)
    Image.fromarray(heat_rgb).save(args.output_dir / "difference-heatmap.png")
    result = {
        "size_px": list(ref.size),
        "color_space": "sRGB",
        "reference_profile": reference_profile,
        "android_profile": android_profile,
        "full_frame": metrics(ref, app),
    }
    if args.glass_roi:
        result["glass_roi"] = metrics(crop(ref, args.glass_roi), crop(app, args.glass_roi))
    if args.source_backdrop:
        source, source_profile = load_srgb(args.source_backdrop)
        source = crop(source, args.reference_rect)
        if source.size != ref.size:
            raise SystemExit(
                f"source backdrop must align with the reference crop; got source={source.size}, reference={ref.size}"
            )
        ref_glass = np.asarray(crop(ref, args.glass_roi), dtype=np.uint8)
        app_glass = np.asarray(crop(app, args.glass_roi), dtype=np.uint8)
        source_glass = np.asarray(crop(source, args.glass_roi), dtype=np.uint8)
        ref_mask = effect_mask(ref_glass, source_glass, args.mask_delta_threshold)
        app_mask = effect_mask(app_glass, source_glass, args.mask_delta_threshold)
        result["changed_region_mask"] = {
            **effect_mask_metrics(ref_mask, app_mask),
            "channel_delta_threshold": args.mask_delta_threshold,
            "reference_backdrop_profile": source_profile,
        }
        Image.fromarray((ref_mask * 255).astype(np.uint8), mode="L").save(
            args.output_dir / "reference-effect-mask.png"
        )
        Image.fromarray((app_mask * 255).astype(np.uint8), mode="L").save(
            args.output_dir / "android-effect-mask.png"
        )
        mask_overlay = np.zeros((*ref_mask.shape, 3), dtype=np.uint8)
        mask_overlay[ref_mask, 0] = 255
        mask_overlay[app_mask, 1] = 255
        mask_overlay[app_mask, 2] = 255
        Image.fromarray(mask_overlay, mode="RGB").save(args.output_dir / "effect-mask-overlay.png")
    if args.backdrop_roi:
        result["backdrop_control_roi"] = metrics(crop(ref, args.backdrop_roi), crop(app, args.backdrop_roi))
    if args.require_backdrop_match:
        control_mae = result["backdrop_control_roi"]["mae_rgb_0_255"]
        result["backdrop_control_pass"] = control_mae <= args.max_backdrop_mae
        result["max_backdrop_mae"] = args.max_backdrop_mae
    (args.output_dir / "metrics.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))
    if args.require_backdrop_match and not result["backdrop_control_pass"]:
        raise SystemExit(
            f"backdrop control MAE {control_mae:.4f} exceeds "
            f"the allowed {args.max_backdrop_mae:.4f}; glass metrics are not valid"
        )


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Liveness gate for reference interactions, not a WebGL parity score.

Checks only a fixed glass ROI at two identical-geometry, time-frozen states.
A changed route label elsewhere or a moving layout cannot satisfy this gate.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--idle", required=True, type=Path)
    parser.add_argument("--pressed", required=True, type=Path)
    parser.add_argument("--glass-roi", default="524,329,392,182")
    parser.add_argument("--backdrop-roi", default="0,0,120,100")
    parser.add_argument("--min-glass-mae", type=float, default=0.4)
    parser.add_argument("--min-changed-share", type=float, default=0.015)
    parser.add_argument("--max-backdrop-mae", type=float, default=1.0)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()

    idle = np.asarray(Image.open(args.idle).convert("RGB"), dtype=np.int16)
    active = np.asarray(Image.open(args.pressed).convert("RGB"), dtype=np.int16)
    if idle.shape != active.shape:
        raise SystemExit("FAIL: mismatched screenshots, no resizing allowed")

    def slice_roi(roi: str) -> tuple[np.ndarray, np.ndarray]:
        x, y, w, h = map(int, roi.split(","))
        if x < 0 or y < 0 or w <= 0 or h <= 0 or x + w > idle.shape[1] or y + h > idle.shape[0]:
            raise SystemExit(f"invalid ROI {roi} for {idle.shape}")
        return idle[y:y+h, x:x+w], active[y:y+h, x:x+w]

    old_glass, new_glass = slice_roi(args.glass_roi)
    old_control, new_control = slice_roi(args.backdrop_roi)
    delta = np.abs(old_glass - new_glass)
    glass_mae = float(delta.mean())
    changed_share = float(np.mean(delta.max(axis=2) > 3))
    backdrop_mae = float(np.abs(old_control - new_control).mean())
    passed = (
        glass_mae >= args.min_glass_mae
        and changed_share >= args.min_changed_share
        and backdrop_mae <= args.max_backdrop_mae
    )
    result = {
        "glass_roi": args.glass_roi, "backdrop_roi": args.backdrop_roi,
        "glass_mae_rgb_0_255": glass_mae,
        "changed_pixel_share_over_3": changed_share,
        "control_backdrop_mae_rgb_0_255": backdrop_mae,
        "interaction_live": passed,
        "note": "Only proves the glass responds to a fixed input; no WebGL parity or animation claim.",
    }
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))
    if not passed:
        raise SystemExit("FAIL: interaction is static in the controlled glass ROI or backdrop changed unexpectedly")


if __name__ == "__main__":
    main()

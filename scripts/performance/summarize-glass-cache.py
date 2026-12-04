#!/usr/bin/env python3
"""Summarize native Reference-Parity shared blur usage from Perfetto counters.

This reports reuse and recorded dimensions, *not* evidence of GPU texture
reuse, successful hardware caching, 120Hz, or optical correctness.
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import Counter
from pathlib import Path


def summarize(rows: list[dict[str, str]]) -> dict[str, object]:
    values: dict[str, list[float]] = {}
    for row in rows:
        name = row.get("name", "").removeprefix("LiquidGlass.")
        try:
            val = float(row["value"])
        except (TypeError, ValueError):
            continue
        if name.startswith("referenceBlur"):
            values.setdefault(name, []).append(val)

    def enabled(key: str) -> int:
        return sum(value > 0.5 for value in values.get(key, []))

    def common_counts(key: str) -> dict[str, int]:
        count = Counter(str(int(v)) for v in values.get(key, []))
        return dict(sorted(count.items(), key=lambda kv: int(kv[0])))

    requests = enabled("referenceBlurRequestEnabled")
    cache_hits = enabled("referenceBlurCacheHit")
    sources = enabled("referenceBlurSourceAvailable")
    return {
        "measurement": "native Perfetto counters; no GPU cache or pixel-parity claim",
        "requested_draws": requests,
        "shared_blur_source_available_draws": sources,
        "shared_blur_cache_hits": cache_hits,
        "cache_hit_share_of_requested": round(cache_hits / requests, 5) if requests else None,
        "blur_radius_millidp_counts": common_counts("referenceBlurRadiusMilliDp"),
        "recording_width_px_counts": common_counts("referenceBlurContentWidth"),
        "recording_height_px_counts": common_counts("referenceBlurContentHeight"),
        "supported_radius_draws": enabled("referenceBlurCacheRadiusSupported"),
        "source_recording_ready_draws": enabled("referenceBlurContentRecordingReady"),
        "cache_record_events": enabled("referenceBlurCacheRecord"),
        "cache_bypass_events": len(values.get("referenceBlurCacheBypassBytes", [])),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("counter_csv", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    with args.counter_csv.open(newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    result = summarize(rows)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
